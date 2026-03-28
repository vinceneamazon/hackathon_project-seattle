import { insforge } from '../lib/insforge';
import { agentChat, AGENT_ROLES, generateImage } from './agentController';
import type { Business, BusinessMemory, Campaign, CampaignDirection, BusinessContext } from '../types';

async function loadBusinessContext(businessId: string): Promise<BusinessContext> {
  const { data: business } = await insforge.database.from('businesses').select('*').eq('id', businessId).single();
  const { data: memories } = await insforge.database.from('business_memory').select('*').eq('business_id', businessId);
  const memory = (memories ?? []).reduce((acc: Record<string, string>, m: { key: string; value: string }) => {
    acc[m.key] = m.value;
    return acc;
  }, {});
  return { businessId, business: business as Business, memory };
}

export async function generateCampaignDirections(businessId: string): Promise<{
  directions: CampaignDirection[];
  campaignId: string;
}> {
  const context = await loadBusinessContext(businessId);

  const response = await agentChat({
    role: AGENT_ROLES.creative,
    messages: [{
      role: 'user',
      content: `Generate a comprehensive set of marketing idea cards for this business. Create 15-25 small, focused cards across these categories:

- "Product Name" — 2-3 naming/branding options
- "Price Strategy" — 2-3 pricing angle options  
- "Hook" — 3-4 attention-grabbing hooks for ads
- "CTA" — 2-3 call-to-action options
- "Target Audience" — 2-3 specific audience segments
- "Channel" — 2-3 marketing channel recommendations
- "Tone" — 2-3 brand voice options
- "Visual Direction" — 2-3 visual style options
- "Campaign Angle" — 3-4 overall campaign concepts
- "Test Idea" — 2-3 quick experiments to try first

Each card should be concise (1-2 sentences max). Mark the best option in each category with recommended: true.

Return JSON array: [{ "id": "unique-id", "category": "Category Name", "content": "the idea", "recommended": true/false, "reasoning": "why recommended (only if recommended)" }]

Business: ${JSON.stringify(context.business)}
Memory: ${JSON.stringify(context.memory)}`,
    }],
    context,
  });

  let cards: { id: string; category: string; content: string; recommended?: boolean; reasoning?: string }[] = [];
  if (response.structured) {
    const s = response.structured;
    cards = Array.isArray(s) ? s : (s as Record<string, unknown>).cards as typeof cards ?? [];
  }

  // Ensure IDs exist
  cards = cards.map((c, i) => ({ ...c, id: c.id || `card-${i}` }));

  // Create draft campaign record
  const { data } = await insforge.database.from('campaigns').insert({
    business_id: businessId,
    campaign_directions: cards as unknown as CampaignDirection[],
    status: 'draft',
  }).select();

  const campaignId = (data as Campaign[])?.[0]?.id ?? '';
  return { cards, campaignId };
}

export async function selectDirectionAndPackage(
  campaignId: string,
  directionIndex: number
): Promise<Campaign> {
  const { data: campaigns } = await insforge.database.from('campaigns')
    .select('*')
    .eq('id', campaignId);
  const campaign = (campaigns as Campaign[])?.[0];
  if (!campaign) throw new Error('Campaign not found');

  const context = await loadBusinessContext(campaign.business_id);
  const selectedDirection = campaign.campaign_directions?.[directionIndex];
  if (!selectedDirection) throw new Error('Invalid direction index');

  // Generate full asset package via Creative Agent
  const response = await agentChat({
    role: AGENT_ROLES.creative,
    messages: [{
      role: 'user',
      content: `Package complete campaign assets for this direction:
Direction: ${JSON.stringify(selectedDirection)}
Business: ${JSON.stringify(context.business)}
Memory: ${JSON.stringify(context.memory)}

Return JSON with: hook, caption, cta, script, visual_direction, recommended_channel, suggested_audience, test_plan`,
    }],
    context,
  });

  const assets = (response.structured ?? {}) as Record<string, string>;

  // Generate AI visual preview
  let generatedImageUrl: string | null = null;
  try {
    const imagePrompt = `Professional ad visual for: ${context.business?.product_name ?? 'product'}. Style: ${assets.visual_direction ?? 'modern and clean'}. Hook: ${assets.hook ?? ''}. Tone: ${context.business?.brand_tone ?? 'professional'}. High quality marketing creative.`;
    generatedImageUrl = await generateImage(imagePrompt);
  } catch {
    // Image generation failed — continue without it
  }

  // Update campaign with full package
  const updateData = {
    selected_direction: directionIndex,
    caption: assets.caption ?? null,
    cta: assets.cta ?? null,
    hook: assets.hook ?? null,
    script: assets.script ?? null,
    visual_direction: assets.visual_direction ?? null,
    recommended_channel: assets.recommended_channel ?? null,
    suggested_audience: assets.suggested_audience ?? null,
    test_plan: assets.test_plan ?? null,
    generated_image_url: generatedImageUrl,
    what_if_simulation: selectedDirection.whatIfSimulation ?? null,
    status: 'packaged' as const,
  };

  await insforge.database.from('campaigns').update(updateData).eq('id', campaignId);

  return { ...campaign, ...updateData } as Campaign;
}
