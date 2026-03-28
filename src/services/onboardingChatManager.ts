import { insforge } from '../lib/insforge';
import { agentChat, AGENT_ROLES, generateImage } from './agentController';
import { processInput, detectInputType } from './contextCapture';
import type { OnboardingSession, OnboardingResponse, ChatMessage, ContextCompleteness, CapturedInput } from '../types';

const REQUIRED_CONTEXT_KEYS = [
  'product_name', 'product_description', 'current_goal',
  'preferred_channel', 'preferred_tone', 'budget_mode',
  'target_audience', 'competitor_inspiration',
];

const GREETING = `Hey! I'm your marketing co-pilot. Tell me about your business — what do you sell, who's it for, and what are you trying to achieve? You can also paste a website URL, drop a product image, or share meeting notes.`;

export async function startConversation(userId: string): Promise<OnboardingSession> {
  return {
    businessId: '',
    conversationHistory: [{ role: 'assistant', content: GREETING }],
    contextCompleteness: { score: 0, missing: [...REQUIRED_CONTEXT_KEYS], sufficient: false, knownFields: {} },
  };
}

export async function sendOnboardingMessage(
  userId: string,
  input: string | File,
  session: OnboardingSession
): Promise<OnboardingResponse> {
  const capturedInputs: CapturedInput[] = [];
  let processedContent: string;

  // Process input via Context Capture Engine
  if (input instanceof File) {
    const captured = await processInput(input, session.businessId || 'temp');
    capturedInputs.push(captured);
    processedContent = `[User shared a file: ${input.name}]\nFile URL: ${captured.fileUrl}`;
  } else {
    const type = detectInputType(input);
    if (type === 'url') {
      const captured = await processInput(input, session.businessId);
      capturedInputs.push(captured);
      processedContent = `[User shared a URL: ${input}]\nPlease analyze this website and extract business context.`;
    } else if (type === 'meeting_notes') {
      const captured = await processInput(input, session.businessId);
      capturedInputs.push(captured);
      processedContent = `[User shared meeting notes]\n${input}`;
    } else {
      processedContent = input;
    }
  }

  // Create business record on first meaningful message if needed
  if (!session.businessId) {
    const { data } = await insforge.database.from('businesses').insert({
      user_id: userId,
      segment_type: 'A',
    }).select();
    if (data && data.length > 0) session.businessId = (data[0] as { id: string }).id;
  }

  // Load current memory
  const { data: memories } = await insforge.database.from('business_memory')
    .select('*').eq('business_id', session.businessId);

  const contextSummary = (memories ?? []).reduce((acc: Record<string, string>, m: { key: string; value: string }) => {
    acc[m.key] = m.value;
    return acc;
  }, {} as Record<string, string>);

  const missingKeys = REQUIRED_CONTEXT_KEYS.filter(k => !contextSummary[k]);

  // Build conversation for Strategy Agent
  const agentMessages: ChatMessage[] = [
    ...session.conversationHistory.filter(m => m.role !== 'system'),
    {
      role: 'system',
      content: `Current known context: ${JSON.stringify(contextSummary)}\nMissing context to naturally collect: ${missingKeys.join(', ')}\nGuide the conversation to fill gaps without feeling like an interrogation. Return JSON with reply, inferredFields, memoryUpdates.`,
    },
    { role: 'user', content: processedContent },
  ];

  const response = await agentChat({
    role: AGENT_ROLES.strategy,
    messages: agentMessages,
    context: { businessId: session.businessId, memory: contextSummary },
  });

  // Parse structured response — extract the conversational reply, not raw JSON
  let reply: string;
  let inferredFields: Record<string, unknown> = {};
  let memoryUpdates: { key: string; value: string }[] = [];

  if (response.structured && typeof response.structured === 'object') {
    const s = response.structured as Record<string, unknown>;
    // The AI returns JSON with a "reply" field — use that as the conversational message
    reply = typeof s.reply === 'string' ? s.reply : response.content;
    inferredFields = (s.inferredFields as Record<string, unknown>) ?? {};
    memoryUpdates = Array.isArray(s.memoryUpdates) ? s.memoryUpdates as { key: string; value: string }[] : [];
    // If reply is still the raw JSON, strip it
    if (reply.startsWith('{') || reply.startsWith('```')) {
      reply = typeof s.reply === 'string' ? s.reply : 'I understood your input — let me process that.';
    }

    // No image generation on onboarding — that's for Screen 2 (Workspace)
  } else {
    reply = response.content;
  }

  // Persist inferred business fields
  if (Object.keys(inferredFields).length > 0) {
    await insforge.database.from('businesses').update(inferredFields).eq('id', session.businessId);
  }

  // Persist memory updates (delete existing key then insert)
  for (const update of memoryUpdates) {
    // Delete existing entry if any
    await insforge.database.from('business_memory')
      .delete()
      .eq('business_id', session.businessId)
      .eq('key', update.key);
    // Insert new entry
    await insforge.database.from('business_memory').insert({
      business_id: session.businessId,
      key: update.key,
      value: update.value,
      source: 'agent',
    });
  }

  // Calculate context completeness — count exact key matches + any extra memory entries
  const allMemoryKeys = new Set([
    ...(memories ?? []).map((m: { key: string }) => m.key),
    ...memoryUpdates.map(u => u.key),
  ]);
  // Also count inferred fields as context
  const inferredCount = Object.keys(inferredFields).length;
  const filledRequired = REQUIRED_CONTEXT_KEYS.filter(k => allMemoryKeys.has(k)).length;
  // Score: required keys filled + bonus for inferred fields (capped at 100)
  const score = Math.min(100, Math.round(((filledRequired + Math.min(inferredCount, 2)) / REQUIRED_CONTEXT_KEYS.length) * 100));

  const knownFields: Record<string, string> = { ...contextSummary };
  for (const u of memoryUpdates) knownFields[u.key] = u.value;

  const completeness: ContextCompleteness = {
    score,
    missing: REQUIRED_CONTEXT_KEYS.filter(k => !allMemoryKeys.has(k)),
    sufficient: score >= 70,
    knownFields,
  };

  return { agentReply: reply, inferredFields, memoryUpdates, contextCompleteness: completeness, capturedInputs };
}
