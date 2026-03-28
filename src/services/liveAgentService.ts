import { insforge } from '../lib/insforge';
import { agentChat, AGENT_ROLES } from './agentController';
import type { ResearchFeed, BusinessContext } from '../types';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

// Track the interval per business so we don't duplicate
const activeIntervals: Record<string, ReturnType<typeof setInterval>> = {};

export async function runResearch(businessId: string): Promise<ResearchFeed[]> {
  // Load business context + memory
  const { data: business } = await insforge.database.from('businesses').select('*').eq('id', businessId).single();
  const { data: memories } = await insforge.database.from('business_memory').select('*').eq('business_id', businessId);

  const memory = (memories ?? []).reduce((acc: Record<string, string>, m: { key: string; value: string }) => {
    acc[m.key] = m.value;
    return acc;
  }, {});

  const biz = business as Record<string, unknown> ?? {};
  const productName = memory.product_name || biz.product_name || 'the product';
  const audience = memory.target_audience || biz.target_audience || '';
  const category = biz.business_category || '';
  const competitors = memory.competitor_inspiration || '';
  const channel = memory.preferred_channel || '';

  const context: BusinessContext = { businessId, business: biz as any, memory };

  // Ask Strategy Agent to generate research findings based on business context
  const response = await agentChat({
    role: AGENT_ROLES.strategy,
    messages: [{
      role: 'user',
      content: `You are a market research analyst. Based on this business context, generate 5-8 research findings that would be valuable for their marketing strategy.

Business: ${productName}
Category: ${category}
Target Audience: ${audience}
Competitors/Inspiration: ${competitors}
Preferred Channel: ${channel}
Full Memory: ${JSON.stringify(memory)}

Research areas to cover:
- Competitor moves (pricing changes, new campaigns, product launches)
- Market trends in their category
- Audience behavior trends on their preferred channels
- Industry news relevant to their business
- Content trends that could inspire their campaigns

Return a JSON array: [{ "type": "competitor|market|trend|news", "title": "short title", "summary": "2-3 sentence finding", "relevance_score": 0-100, "is_urgent": true/false }]

Make findings specific and actionable, not generic. Reference real trends and patterns.`,
    }],
    context,
  });

  let findings: Omit<ResearchFeed, 'id' | 'business_id' | 'created_at' | 'processed' | 'source_url'>[] = [];
  if (response.structured) {
    const s = response.structured;
    findings = Array.isArray(s) ? s : (s as Record<string, unknown>).findings as typeof findings ?? [];
  }

  // Store findings in research_feed table
  const stored: ResearchFeed[] = [];
  for (const finding of findings) {
    const { data } = await insforge.database.from('research_feed').insert({
      business_id: businessId,
      type: finding.type || 'market',
      title: finding.title || 'Research Finding',
      summary: finding.summary || '',
      source_url: null,
      relevance_score: Math.min(100, Math.max(0, finding.relevance_score ?? 50)),
      is_urgent: finding.is_urgent ?? false,
      processed: false,
    }).select();
    if (data && (data as ResearchFeed[]).length > 0) {
      stored.push((data as ResearchFeed[])[0]);
    }
  }

  return stored;
}

export function startAutoResearch(businessId: string, onComplete?: (findings: ResearchFeed[]) => void): void {
  // Don't start if already running
  if (activeIntervals[businessId]) return;

  // Run immediately on first click
  runResearch(businessId).then(findings => {
    onComplete?.(findings);
  }).catch(console.error);

  // Then repeat every 6 hours
  activeIntervals[businessId] = setInterval(() => {
    runResearch(businessId).then(findings => {
      onComplete?.(findings);
    }).catch(console.error);
  }, SIX_HOURS_MS);
}

export function stopAutoResearch(businessId: string): void {
  if (activeIntervals[businessId]) {
    clearInterval(activeIntervals[businessId]);
    delete activeIntervals[businessId];
  }
}

export function isResearchActive(businessId: string): boolean {
  return !!activeIntervals[businessId];
}

export async function getUnprocessedFindings(businessId: string): Promise<ResearchFeed[]> {
  const { data } = await insforge.database.from('research_feed')
    .select('*')
    .eq('business_id', businessId)
    .eq('processed', false)
    .order('relevance_score', { ascending: false });
  return (data ?? []) as ResearchFeed[];
}

export async function markFindingProcessed(findingId: string): Promise<void> {
  await insforge.database.from('research_feed')
    .update({ processed: true })
    .eq('id', findingId);
}
