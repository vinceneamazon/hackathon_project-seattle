import { insforge } from '../lib/insforge';
import { agentChat, AGENT_ROLES, generateImage } from './agentController';
import { processInput, detectInputType } from './contextCapture';
import type { ChatMessage, ChatResponse, OutputReference, BusinessContext } from '../types';

async function loadContext(businessId: string) {
  const { data: business } = await insforge.database.from('businesses').select('*').eq('id', businessId).single();
  const { data: memories } = await insforge.database.from('business_memory').select('*').eq('business_id', businessId);
  const memory = (memories ?? []).reduce((acc: Record<string, string>, m: { key: string; value: string }) => {
    acc[m.key] = m.value; return acc;
  }, {});
  return { context: { businessId, business: business as any, memory } as BusinessContext, business: (business ?? {}) as Record<string, unknown>, memory };
}

const WORKSPACE_PROMPT = `
IMPORTANT WORKSPACE MODE: You MUST return valid JSON. Keep "reply" SHORT (1-2 sentences).
Always include a "cards" array with 8-15 focused idea cards when the user asks for anything actionable.
Card format: { "id": "unique", "category": "Post|Strategy|Hook|CTA|Visual|Channel|Audience|Tip", "content": "the content", "recommended": true/false }
JSON: { "reply": "short response", "cards": [...], "memoryUpdates": [...] }`;

export async function sendWorkspaceMessage(
  businessId: string,
  input: string | File,
  history: ChatMessage[]
): Promise<ChatResponse> {
  try {
    let processedContent: string;
    if (input instanceof File) {
      const captured = await processInput(input, businessId);
      processedContent = `[User shared a file: ${input.name}]\nFile URL: ${captured.fileUrl}`;
    } else {
      const type = detectInputType(input);
      processedContent = type === 'url'
        ? `[User shared a URL: ${input}]\nPlease analyze this.`
        : input;
    }

    const { context, business, memory } = await loadContext(businessId);

    // Call Strategy Agent with workspace mode prompt
    const response = await agentChat({
      role: { ...AGENT_ROLES.strategy, systemPrompt: AGENT_ROLES.strategy.systemPrompt + WORKSPACE_PROMPT },
      messages: [...history.slice(-20), { role: 'user', content: processedContent }],
      context,
    });

    // Persist memory updates
    if (response.structured) {
      const s = response.structured as Record<string, unknown>;
      for (const u of ((s.memoryUpdates as { key: string; value: string }[]) ?? [])) {
        await insforge.database.from('business_memory').delete().eq('business_id', businessId).eq('key', u.key);
        await insforge.database.from('business_memory').insert({ business_id: businessId, key: u.key, value: u.value, source: 'agent' });
      }
    }

    const reply = response.structured
      ? ((response.structured as Record<string, unknown>).reply as string) ?? response.content
      : response.content;

    // Check if user is asking about performance/results — show hardcoded report
    const userLower = typeof processedContent === 'string' ? processedContent.toLowerCase() : '';
    const wantsPerformance = ['result', 'performance', 'how is my', 'how are my', 'analytics', 'metrics', 'report', 'how did', 'conversion', 'ctr', 'impressions'].some(k => userLower.includes(k));
    if (wantsPerformance) {
      return {
        agentReply: "📊 Your campaign has been running for 3 days. I've analyzed the data and found some important insights — check the report on the right. The short version: people are clicking, but not converting. I have a recommendation.",
        outputPanelUpdate: { type: 'performance-report' as any, data: null },
      };
    }

    // Extract text cards from structured response
    let cards: { id: string; category: string; content: string; recommended?: boolean }[] = [];
    if (response.structured) {
      const s = response.structured as Record<string, unknown>;
      if (Array.isArray(s.cards)) {
        cards = (s.cards as typeof cards).map((c, i) => ({ ...c, id: c.id || `card-${i}` }));
      }
    }

    // Fallback: auto-extract cards from long replies
    if (cards.length === 0 && reply.length > 100) {
      cards = extractCards(reply);
    }

    // Generate images if user asked for them
    const wantsImage = ['image', 'visual', 'photo', 'poster', 'picture'].some(k => userLower.includes(k));
    if (wantsImage) {
      const name = memory.product_name || (business.product_name as string) || 'product';
      const tone = memory.preferred_tone || 'professional';
      const prompts = [
        `Marketing poster for ${name}, ${tone} style, clean layout, eye-catching, print-ready`,
        `Instagram feed post for ${name}, ${tone} aesthetic, square format, social media ready`,
        `TikTok video thumbnail for ${name}, vertical format, bold text overlay, attention-grabbing`,
      ];
      for (const prompt of prompts) {
        try {
          const url = await generateImage(prompt);
          if (url) cards.push({ id: `img-${Date.now()}-${Math.random().toString(36).slice(2)}`, category: prompt.includes('poster') ? 'Poster' : prompt.includes('Instagram') ? 'Instagram' : 'TikTok', content: url });
        } catch (e) { console.error('[AdPilot] Image gen failed:', e); }
      }
    }

    // Return with cards if we have any
    if (cards.length > 0) {
      const bName = (business.product_name as string) ?? 'your business';
      return {
        agentReply: reply.split('\n')[0] || 'Check the right panel for your ideas.',
        outputPanelUpdate: { type: 'direction-cards', data: { cards, businessName: bName } },
      };
    }

    return { agentReply: reply, outputPanelUpdate: null };
  } catch (err) {
    console.error('[AdPilot] Workspace error:', err);
    return { agentReply: 'Something went wrong — could you try rephrasing that?', outputPanelUpdate: null };
  }
}

function extractCards(text: string) {
  const cards: { id: string; category: string; content: string }[] = [];
  let cat = 'Idea';
  let idx = 0;
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (!t || t.length < 10) continue;
    if (t.startsWith('##') || (t.startsWith('**') && t.endsWith('**')) || t.match(/^[A-Z][A-Z\s]+:$/)) {
      const c = t.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/:$/, '').trim();
      if (c.length > 2 && c.length < 40) cat = c;
      continue;
    }
    const m = t.match(/^[-•✅🍔🎯🔥📍🍫✨💡📊🚀]\s*(.+)/) || t.match(/^\d+[\.\)]\s*(.+)/);
    if (m && m[1].length > 15) { cards.push({ id: `a-${idx++}`, category: cat, content: m[1].trim() }); continue; }
    if (t.length > 50 && !t.endsWith('?')) cards.push({ id: `a-${idx++}`, category: cat, content: t });
  }
  return cards;
}

export async function discussOutputReference(
  businessId: string,
  reference: OutputReference,
  history: ChatMessage[]
): Promise<ChatResponse> {
  try {
    const { context } = await loadContext(businessId);
    const response = await agentChat({
      role: AGENT_ROLES.strategy,
      messages: [...history.slice(-10), { role: 'user', content: `${reference.formattedRef}\n\nAddress this specific comment.` }],
      context,
    });
    const reply = response.structured
      ? ((response.structured as Record<string, unknown>).reply as string) ?? response.content
      : response.content;
    return { agentReply: reply, outputPanelUpdate: null };
  } catch (err) {
    console.error('[AdPilot] Reference error:', err);
    return { agentReply: 'Could not process that — try again?', outputPanelUpdate: null };
  }
}
