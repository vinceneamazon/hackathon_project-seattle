// ============================================================
// Database Models
// ============================================================

export interface Business {
  id: string;
  user_id: string;
  product_name: string | null;
  product_image: string | null;
  logo: string | null;
  price: number | null;
  product_description: string | null;
  website_url: string | null;
  social_profile_url: string | null;
  business_category: string | null;
  target_audience: string | null;
  price_positioning: 'budget' | 'mid-range' | 'premium' | null;
  brand_tone: string | null;
  segment_type: 'A' | 'B' | 'C' | null;
  data_maturity: 'none' | 'basic' | 'advanced' | null;
  marketing_maturity: 'beginner' | 'intermediate' | 'advanced' | null;
  growth_mode: 'launch' | 'grow' | 'scale' | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessMemory {
  id: string;
  business_id: string;
  key: string;
  value: string;
  source: 'user' | 'agent';
  created_at: string;
  updated_at: string;
}

export interface CampaignDirection {
  type: 'conversion-first' | 'brand-first' | 'test-first';
  title: string;
  description: string;
  recommended: boolean;
  recommendationReason?: string;
  whatIfSimulation: WhatIfEstimate;
}

export interface WhatIfEstimate {
  estimatedReach: string;
  estimatedCTR: string;
  estimatedCPA: string;
  confidence: 'low' | 'medium' | 'high';
  assumptions: string[];
}

export interface Campaign {
  id: string;
  business_id: string;
  campaign_directions: CampaignDirection[] | null;
  selected_direction: number | null;
  caption: string | null;
  cta: string | null;
  hook: string | null;
  script: string | null;
  visual_direction: string | null;
  recommended_channel: string | null;
  suggested_audience: string | null;
  test_plan: string | null;
  generated_image_url: string | null;
  what_if_simulation: WhatIfEstimate | null;
  status: 'draft' | 'packaged' | 'launched';
  created_at: string;
  updated_at: string;
}

export interface ChannelMetrics {
  impressions: number;
  clicks: number;
  ctr: number;
  conversions: number;
}

export interface AudienceMetrics {
  segment: string;
  impressions: number;
  clicks: number;
  conversionRate: number;
}

export interface Performance {
  id: string;
  campaign_id: string;
  impressions: number;
  clicks: number;
  ctr: number;
  conversions: number;
  cpc: number;
  cpa: number;
  channel_performance: Record<string, ChannelMetrics>;
  audience_performance: Record<string, AudienceMetrics>;
  ai_diagnosis: AIDiagnosis | null;
  recommended_actions: Recommendation[];
  recommended_partner_type: string | null;
  created_at: string;
  updated_at: string;
}

export interface ResearchFeed {
  id: string;
  business_id: string;
  type: 'competitor' | 'market' | 'trend' | 'news';
  title: string;
  summary: string;
  source_url: string | null;
  relevance_score: number;
  is_urgent: boolean;
  processed: boolean;
  created_at: string;
}

// ============================================================
// Agent System
// ============================================================

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AgentRole {
  name: 'strategy' | 'creative' | 'growth';
  systemPrompt: string;
  model: string;
}

export interface AgentRequest {
  role: AgentRole;
  messages: ChatMessage[];
  context: BusinessContext;
}

export interface AgentResponse {
  content: string;
  structured?: Record<string, unknown>;
  tokensUsed: number;
}

export interface BusinessContext {
  businessId: string;
  business?: Business;
  memory?: Record<string, string>;
}

// ============================================================
// War Room
// ============================================================

export interface WarRoomTurn {
  agent: AgentRole['name'];
  content: string;
  timestamp: string;
}

export interface WarRoomDebate {
  topic: string;
  turns: WarRoomTurn[];
  userInterjections: ChatMessage[];
  summary: string | null;
  actionableOutputs: Record<string, unknown>[];
}

export interface WarRoomSummary {
  topic: string;
  keyArguments: { agent: string; position: string }[];
  consensus: string | null;
  actionableOutputs: Record<string, unknown>[];
  recommendations: string[];
  finalProposal?: string;
}

// ============================================================
// Interactive Output Panel
// ============================================================

export type OutputContentType =
  | 'direction-cards'
  | 'campaign-package'
  | 'ai-image'
  | 'performance-dashboard'
  | 'diagnosis-nba'
  | 'research-feed'
  | 'war-room-summary'
  | 'empty';

export interface OutputPanelContent {
  type: OutputContentType;
  data: unknown;
}

export interface OutputReference {
  elementType: string;
  elementId: string;
  selectedText?: string;
  userComment: string;
  formattedRef: string;
}

export interface OutputAnnotation {
  elementId: string;
  elementType: string;
  selectedText?: string;
  comment: string;
  timestamp: string;
}

// ============================================================
// AI Diagnosis & Recommendations
// ============================================================

export interface AIDiagnosis {
  whatsWorking: string[];
  funnelWeakness: string;
  explanation: string;
}

export interface Recommendation {
  priority: 1 | 2 | 3;
  action: string;
  rationale: string;
  type: 'optimize' | 'expand' | 'test' | 'collaborate';
  partnerSuggestion?: PartnerSuggestion;
}

export interface PartnerSuggestion {
  type: 'creator' | 'kol' | 'agency';
  reason: string;
}

// ============================================================
// Context Capture
// ============================================================

export type InputType = 'text' | 'url' | 'file' | 'meeting_notes';

export interface CapturedInput {
  type: InputType;
  raw: string | File;
  extracted: Record<string, string> | null;
  fileUrl: string | null;
}

// ============================================================
// Onboarding / Session
// ============================================================

export interface ContextCompleteness {
  score: number;
  missing: string[];
  sufficient: boolean;
  knownFields: Record<string, string>;
}

export interface OnboardingSession {
  businessId: string;
  conversationHistory: ChatMessage[];
  contextCompleteness: ContextCompleteness;
}

export interface OnboardingResponse {
  agentReply: string;
  inferredFields: Partial<Business>;
  memoryUpdates: { key: string; value: string }[];
  contextCompleteness: ContextCompleteness;
  capturedInputs: CapturedInput[];
}

export interface ChatResponse {
  agentReply: string;
  outputPanelUpdate: OutputPanelContent | null;
}
