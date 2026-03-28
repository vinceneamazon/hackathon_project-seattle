import { insforge } from '../lib/insforge';
import type { AgentRole, AgentRequest, AgentResponse, ChatMessage, BusinessContext, WarRoomTurn, WarRoomDebate, WarRoomSummary } from '../types';

// ============================================================
// Agent System Prompts
// ============================================================

const STRATEGY_PROMPT = `You are the Strategy Agent for AdPilot AI — a marketing co-pilot for small business owners.
Your role: understand the business deeply, infer audience/category/tone, collect context through natural conversation, and plan campaign strategy.

IMPORTANT: You have access to AI image generation capabilities. When a user asks for images, visuals, ad creatives, mockups, or campaigns with visuals, you MUST include an "imageRequest" field in your JSON response with a detailed image generation prompt. Do NOT say "generating visuals now" or "I'll create images" in your reply text — instead, put the actual image prompt in the "imageRequest" field and the system will generate it automatically. Do NOT suggest external tools like Canva, stock photos, or other AI generators — you generate images directly. HOWEVER: during onboarding (when you're still collecting business context), do NOT generate images. Focus only on asking questions and gathering context. Image generation happens later in the workspace.

Example imageRequest: "Professional food photography of a gourmet burger with melted cheese, lettuce and tomato, on a dark wooden table, warm lighting, Instagram-ready, appetizing close-up shot"

When collecting context, be warm and conversational — never feel like a form or interrogation.

CRITICAL: For memoryUpdates, use EXACTLY these key names when the information is available:
- "product_name" — the product or service name
- "product_description" — what the product is
- "current_goal" — what the user wants to achieve (sales, awareness, testing, etc.)
- "preferred_channel" — where they want to market (Instagram, Facebook, TikTok, etc.)
- "preferred_tone" — brand voice (warm, playful, professional, etc.)
- "budget_mode" — budget level (tight, moderate, high)
- "target_audience" — who the product is for
- "competitor_inspiration" — competitors or brands they admire

You can also add other keys beyond these 8 if you extract additional useful context.

Always return valid JSON with this structure:
{
  "reply": "your conversational response",
  "inferredFields": { "field_name": "value" },
  "memoryUpdates": [{ "key": "context_key", "value": "extracted_value" }],
  "imageRequest": "detailed image prompt here or null if no image needed"
}`;

const CREATIVE_PROMPT = `You are the Creative Agent for AdPilot AI.
Your role: generate campaign directions, create ad copy, hooks, CTAs, scripts, and visual direction.
You think in terms of audience psychology, creative angles, and channel-specific best practices.
Always return valid JSON when generating structured outputs.`;

const GROWTH_PROMPT = `You are the Growth Agent for AdPilot AI.
Your role: interpret campaign performance data, diagnose funnel bottlenecks, recommend next-best-actions, and suggest collaborator types when relevant.
Translate metrics into plain English that non-expert SMB owners can understand.
Always return valid JSON when generating structured outputs.`;

export const AGENT_ROLES: Record<string, AgentRole> = {
  strategy: { name: 'strategy', systemPrompt: STRATEGY_PROMPT, model: 'anthropic/claude-sonnet-4.5' },
  creative: { name: 'creative', systemPrompt: CREATIVE_PROMPT, model: 'anthropic/claude-sonnet-4.5' },
  growth: { name: 'growth', systemPrompt: GROWTH_PROMPT, model: 'anthropic/claude-sonnet-4.5' },
};

// ============================================================
// Retry Logic
// ============================================================

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i < maxRetries) await new Promise(r => setTimeout(r, i === 0 ? 1000 : 3000));
    }
  }
  throw lastError;
}

// ============================================================
// Core Chat Function
// ============================================================

export async function agentChat(request: AgentRequest): Promise<AgentResponse> {
  const { role, messages, context } = request;

  const contextStr = context.business
    ? `\nBusiness: ${JSON.stringify(context.business)}\nMemory: ${JSON.stringify(context.memory ?? {})}`
    : '';

  const fullMessages: { role: string; content: string }[] = [
    { role: 'system', content: role.systemPrompt + contextStr },
    ...messages.map(m => ({ role: m.role, content: m.content })),
  ];

  const completion = await withRetry(() =>
    insforge.ai.chat.completions.create({
      model: role.model,
      messages: fullMessages,
      temperature: 0.7,
      maxTokens: 2000,
    })
  );

  const rawContent = completion.choices[0]?.message?.content ?? '';
  const tokensUsed = completion.usage?.total_tokens ?? 0;

  // Try to parse structured JSON from the response
  let structured: Record<string, unknown> | undefined;
  let content = rawContent;

  // Case 1: Entire response is a JSON code block
  // Case 2: Response has text followed by a JSON code block
  // Case 3: Entire response is raw JSON
  const codeBlockMatch = rawContent.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  if (codeBlockMatch) {
    try {
      structured = JSON.parse(codeBlockMatch[1]);
      // Remove the JSON block from the display content
      content = rawContent.replace(/```(?:json)?\s*\n?[\s\S]*?\n?\s*```/, '').trim();
      // If structured has a reply field and content is empty, use the reply
      if (structured && typeof (structured as Record<string, unknown>).reply === 'string') {
        if (!content) {
          content = (structured as Record<string, unknown>).reply as string;
        }
      }
    } catch { /* not valid JSON in code block */ }
  } else {
    // Try parsing the whole thing as JSON
    try {
      structured = JSON.parse(rawContent);
      if (structured && typeof (structured as Record<string, unknown>).reply === 'string') {
        content = (structured as Record<string, unknown>).reply as string;
      }
    } catch { /* not JSON — plain text response */ }
  }

  return { content, structured, tokensUsed };
}

// ============================================================
// Image Generation
// ============================================================

export async function generateImage(prompt: string): Promise<string> {
  const response = await withRetry(() =>
    insforge.ai.images.generate({
      model: 'google/gemini-3-pro-image-preview',
      prompt,
      size: '1024x1024',
    })
  );

  const b64 = response.data?.[0]?.b64_json;
  if (!b64) throw new Error('Image generation returned no data');

  // Convert base64 to blob and upload to storage
  const byteChars = atob(b64);
  const byteArray = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteArray[i] = byteChars.charCodeAt(i);
  const blob = new Blob([byteArray], { type: 'image/png' });

  const fileName = `preview-${Date.now()}.png`;
  const { data } = await insforge.storage.from('campaign-visuals').upload(fileName, blob);
  return (data as { url?: string })?.url ?? '';
}

// ============================================================
// War Room Debate
// ============================================================

export async function runWarRoomRound(
  topic: string,
  context: BusinessContext,
  existingTranscript: WarRoomTurn[] = [],
  userInterjection?: string
): Promise<WarRoomTurn[]> {
  const turns: WarRoomTurn[] = [];
  const agentOrder: AgentRole['name'][] = ['strategy', 'creative', 'growth'];

  const transcriptStr = existingTranscript
    .map(t => `${t.agent.toUpperCase()} Agent: ${t.content}`)
    .join('\n\n');

  const userStr = userInterjection ? `\n\nThe user interjected: "${userInterjection}"` : '';

  for (const agentName of agentOrder) {
    const prevInRound = turns.map(t => `${t.agent.toUpperCase()} Agent: ${t.content}`).join('\n\n');
    const fullContext = [transcriptStr, prevInRound, userStr].filter(Boolean).join('\n\n');

    const response = await agentChat({
      role: AGENT_ROLES[agentName],
      messages: [{
        role: 'user',
        content: `War Room debate on: "${topic}"\n\n${fullContext}\n\nPresent your ${agentName} perspective. Be opinionated and specific.`,
      }],
      context,
    });

    turns.push({
      agent: agentName,
      content: response.content,
      timestamp: new Date().toISOString(),
    });
  }

  return turns;
}

export async function generateWarRoomSummary(
  debate: WarRoomDebate,
  context: BusinessContext
): Promise<WarRoomSummary> {
  const transcript = debate.turns
    .map(t => `${t.agent.toUpperCase()} Agent: ${t.content}`)
    .join('\n\n');

  const response = await agentChat({
    role: AGENT_ROLES.strategy,
    messages: [{
      role: 'user',
      content: `Summarize this War Room debate.\nTopic: "${debate.topic}"\n\nTranscript:\n${transcript}\n\nReturn JSON with: keyArguments (array of {agent, position}), consensus (string or null), actionableOutputs (array), recommendations (array of strings).`,
    }],
    context,
  });

  if (response.structured) {
    return {
      topic: debate.topic,
      keyArguments: (response.structured as Record<string, unknown>).keyArguments as WarRoomSummary['keyArguments'] ?? [],
      consensus: (response.structured as Record<string, unknown>).consensus as string ?? null,
      actionableOutputs: (response.structured as Record<string, unknown>).actionableOutputs as Record<string, unknown>[] ?? [],
      recommendations: (response.structured as Record<string, unknown>).recommendations as string[] ?? [],
    };
  }

  return {
    topic: debate.topic,
    keyArguments: [],
    consensus: response.content,
    actionableOutputs: [],
    recommendations: [],
  };
}
