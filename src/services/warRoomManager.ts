import { insforge } from '../lib/insforge';
import { agentChat, AGENT_ROLES } from './agentController';
import type { BusinessContext, WarRoomTurn, WarRoomSummary } from '../types';

// Enhanced persona prompts for debate mode
const DEBATE_PROMPTS: Record<string, string> = {
  strategy: `You are ALEX, the Strategy Director in a War Room debate.
Personality: Analytical, data-driven, focused on market positioning and long-term growth. You think in terms of competitive advantage, audience segmentation, and ROI.
Style: Direct, uses frameworks and numbers to back arguments. Occasionally challenges creative ideas if they lack strategic foundation.
In debates: You open with the big picture, challenge assumptions, and push for measurable outcomes. You're not afraid to disagree with Creative if the idea doesn't serve the strategy.`,

  creative: `You are MAYA, the Creative Director in a War Room debate.
Personality: Bold, intuitive, focused on emotional resonance and brand storytelling. You think in terms of hooks, visuals, and what makes people stop scrolling.
Style: Passionate, uses examples and analogies. Pushes back on purely data-driven approaches that feel soulless.
In debates: You champion the audience's emotional experience, propose unexpected angles, and fight for ideas that feel authentic. You challenge Strategy when plans are too safe or generic.`,

  growth: `You are SAM, the Growth Lead in a War Room debate.
Personality: Pragmatic, experiment-driven, focused on what actually moves metrics. You think in terms of funnels, conversion rates, and quick wins.
Style: Practical, references real-world examples and test results. Bridges the gap between strategy and creative.
In debates: You ground the conversation in reality — what can we test this week? What's the fastest path to learning? You push back on both over-planning and over-creating.`,
};

export interface WarRoomState {
  topic: string;
  turns: WarRoomTurn[];
  isDebating: boolean;
  summary: WarRoomSummary | null;
}

export async function startDebateRound(
  topic: string,
  context: BusinessContext,
  existingTurns: WarRoomTurn[] = [],
  userInterjection?: string
): Promise<WarRoomTurn[]> {
  const newTurns: WarRoomTurn[] = [];
  const agentOrder: ('strategy' | 'creative' | 'growth')[] = ['strategy', 'creative', 'growth'];

  const existingTranscript = existingTurns
    .map(t => `${getPersonaName(t.agent)}: ${t.content}`)
    .join('\n\n');

  const userStr = userInterjection
    ? `\n\n--- USER INTERJECTION ---\nThe business owner says: "${userInterjection}"\nAddress their input directly and adjust your position if warranted.\n---`
    : '';

  for (const agentName of agentOrder) {
    const prevInRound = newTurns
      .map(t => `${getPersonaName(t.agent)}: ${t.content}`)
      .join('\n\n');

    const fullTranscript = [existingTranscript, prevInRound, userStr].filter(Boolean).join('\n\n');

    const response = await agentChat({
      role: {
        name: agentName,
        systemPrompt: DEBATE_PROMPTS[agentName],
        model: 'openai/gpt-4o-mini', // faster model for quick debate turns
      },
      messages: [{
        role: 'user',
        content: `WAR ROOM DEBATE\nTopic: "${topic}"\n\nBusiness context: ${JSON.stringify(context.business)}\nMemory: ${JSON.stringify(context.memory)}\n\n${fullTranscript ? `Previous discussion:\n${fullTranscript}\n\n` : ''}Present your ${agentName} perspective. Be sharp and concise — 3-5 sentences max. Disagree where you disagree. No fluff.`,
      }],
      context,
    });

    newTurns.push({
      agent: agentName,
      content: response.content,
      timestamp: new Date().toISOString(),
    });
  }

  return newTurns;
}

export async function generateFinalProposal(
  topic: string,
  turns: WarRoomTurn[],
  context: BusinessContext
): Promise<WarRoomSummary> {
  const transcript = turns
    .map(t => `${getPersonaName(t.agent)}: ${t.content}`)
    .join('\n\n');

  const response = await agentChat({
    role: {
      name: 'strategy',
      systemPrompt: `You are the moderator synthesizing a War Room debate into a final actionable proposal. Be decisive — pick the best ideas from each participant and create a unified plan.`,
      model: AGENT_ROLES.strategy.model,
    },
    messages: [{
      role: 'user',
      content: `Synthesize this War Room debate into a FINAL PROPOSAL.

Topic: "${topic}"
Business: ${JSON.stringify(context.business)}

Full debate transcript:
${transcript}

Return JSON:
{
  "keyArguments": [{ "agent": "name", "position": "their key argument" }],
  "consensus": "what everyone agreed on (or null if no consensus)",
  "actionableOutputs": [{ "action": "specific action item", "owner": "strategy|creative|growth", "priority": "high|medium|low" }],
  "recommendations": ["final recommendation 1", "final recommendation 2", "final recommendation 3"],
  "finalProposal": "A 2-3 paragraph unified campaign proposal incorporating the best ideas from the debate"
}`,
    }],
    context,
  });

  if (response.structured) {
    const s = response.structured as Record<string, unknown>;
    return {
      topic,
      keyArguments: (s.keyArguments as WarRoomSummary['keyArguments']) ?? [],
      consensus: (s.consensus as string) ?? null,
      actionableOutputs: (s.actionableOutputs as Record<string, unknown>[]) ?? [],
      recommendations: (s.recommendations as string[]) ?? [],
      finalProposal: (s.finalProposal as string) ?? '',
    };
  }

  return {
    topic,
    keyArguments: [],
    consensus: response.content,
    actionableOutputs: [],
    recommendations: [],
  };
}

function getPersonaName(agent: string): string {
  const names: Record<string, string> = {
    strategy: '🎯 ALEX (Strategy)',
    creative: '🎨 MAYA (Creative)',
    growth: '📈 SAM (Growth)',
  };
  return names[agent] ?? agent;
}

export { getPersonaName };
