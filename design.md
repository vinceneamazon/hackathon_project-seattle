# Design Document: AdPilot AI

## Overview

AdPilot AI is a desktop-first web workspace (React + Vite + Tailwind CSS 3.4) that enables SMB owners with zero marketing knowledge to launch and optimize ad campaigns through AI-guided workflows. The application is powered by three internal agent roles — Strategy, Creative, and Growth — each implemented as distinct system prompts hitting a single InsForge AI endpoint. These agents collaboratively research the user's business, generate campaign packages with AI-created visuals, and provide plain-English performance diagnosis with actionable next steps.

The system follows a three-screen progressive workflow: (1) Business Intake + Live Mode conversation for context gathering, (2) Campaign Package generation with multiple direction cards and AI-generated ad previews, and (3) Performance Dashboard with real-time AI diagnosis. All backend operations use the InsForge BaaS platform (PostgreSQL via PostgREST, Auth, Storage, AI) accessed through the TypeScript SDK. For MVP, performance data is mocked while AI diagnosis calls are real, and the personalization engine defaults to Segment A (first-time marketer) with architecture ready for future segment expansion.

## Architecture

The application follows a client-heavy architecture where the React frontend orchestrates all agent interactions, database operations, and storage management through the InsForge SDK. There is no custom backend server — InsForge BaaS handles auth, database, storage, and AI completions.

```mermaid
graph TD
    subgraph "Frontend — React + Vite + Tailwind 3.4"
        UI[UI Layer — 3 Screens]
        SM[State Management — React Context + Hooks]
        AC[Agent Controller]
        SDK[InsForge SDK Client]
    end

    subgraph "Agent System — System Prompts"
        SA[Strategy Agent Prompt]
        CA[Creative Agent Prompt]
        GA[Growth Agent Prompt]
    end

    subgraph "InsForge BaaS"
        AUTH[InsForge Auth]
        DB[(PostgreSQL via PostgREST)]
        STORE[InsForge Storage]
        AI[InsForge AI Endpoint]
    end

    UI --> SM
    SM --> AC
    SM --> SDK
    AC --> SDK

    SDK --> AUTH
    SDK --> DB
    SDK --> STORE
    SDK --> AI

    AC -- "system prompt" --> SA
    AC -- "system prompt" --> CA
    AC -- "system prompt" --> GA

    SA --> AI
    CA --> AI
    GA --> AI
```

### Request Flow

```mermaid
sequenceDiagram
    participant U as User
    participant UI as React UI
    participant AC as Agent Controller
    participant SDK as InsForge SDK
    participant AI as InsForge AI
    participant DB as PostgreSQL
    participant S as Storage

    Note over U,S: Screen 1 — Intake + Live Mode
    U->>UI: Fill business intake form
    UI->>SDK: Upload product image / logo
    SDK->>S: store file
    S-->>SDK: file URL
    UI->>SDK: Insert business record
    SDK->>DB: INSERT INTO businesses
    DB-->>SDK: {data, error}

    U->>UI: Start Live Mode chat
    UI->>AC: Send message + business context
    AC->>SDK: AI chat (Strategy Agent prompt)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: inferred fields + follow-up question
    SDK-->>AC: response
    AC->>SDK: Upsert business_memory
    SDK->>DB: INSERT/UPDATE business_memory
    AC-->>UI: AI response + updated context indicator
    UI-->>U: Display understanding + plan

    Note over U,S: Screen 2 — Campaign Package
    U->>UI: Confirm goal + preferences
    UI->>AC: Request campaign directions
    AC->>SDK: AI chat (Creative Agent prompt)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: 2-3 direction cards + recommendation
    AC-->>UI: Direction cards with what-if estimates

    U->>UI: Select direction
    UI->>AC: Request asset generation
    AC->>SDK: AI chat (Creative Agent — asset packaging)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: hook, caption, CTA, script, visual direction
    AC->>SDK: AI image generation (Gemini 3 Pro)
    SDK->>AI: POST /ai/images/generations
    AI-->>SDK: generated image URL
    AC->>SDK: Insert campaign record
    SDK->>DB: INSERT INTO campaigns
    AC-->>UI: Complete campaign package + preview image
    UI-->>U: Display final package

    Note over U,S: Screen 3 — Performance & Guidance
    UI->>SDK: Fetch campaign + mocked performance data
    SDK->>DB: SELECT FROM performance
    DB-->>SDK: performance metrics
    UI->>AC: Request AI diagnosis
    AC->>SDK: AI chat (Growth Agent prompt + perf data)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: diagnosis + recommendations
    AC->>SDK: Update performance record
    SDK->>DB: UPDATE performance
    AC-->>UI: Diagnosis + next-best-actions
    UI-->>U: Display insights + recommendations
```

## Components and Interfaces

### Component 1: InsForge SDK Client

**Purpose**: Singleton client instance for all backend communication — auth, database, storage, and AI.

```typescript
// lib/insforge.ts
import { createClient } from '@insforge/sdk';

export const insforge = createClient({
  baseUrl: 'https://7ejindf8.us-west.insforge.app',
  anonKey: process.env.VITE_INSFORGE_ANON_KEY!,
});
```

**Responsibilities**:
- Provide authenticated access to all InsForge services
- Handle session token refresh automatically
- Expose typed methods for DB, Auth, Storage, AI

---

### Component 2: Agent Controller

**Purpose**: Orchestrates all AI interactions by selecting the correct system prompt (Strategy, Creative, or Growth) and managing conversation context.

```typescript
interface AgentRole {
  name: 'strategy' | 'creative' | 'growth';
  systemPrompt: string;
  model: string;
}

interface AgentRequest {
  role: AgentRole;
  messages: ChatMessage[];
  context: BusinessContext;
}

interface AgentResponse {
  content: string;
  structured?: Record<string, unknown>; // parsed JSON when agent returns structured data
  tokensUsed: number;
}

interface AgentController {
  chat(request: AgentRequest): Promise<AgentResponse>;
  generateImage(prompt: string, model?: string): Promise<string>; // returns image URL
}
```

**Responsibilities**:
- Route requests to the correct agent role via system prompt selection
- Inject business context and memory into every AI call
- Parse structured JSON responses from agents
- Handle AI image generation for campaign visuals
- Manage conversation history per session

---

### Component 3: Business Intake Manager

**Purpose**: Handles the Screen 1 workflow — form submission, file uploads, AI understanding, and Live Mode conversation.

```typescript
interface BusinessIntakeManager {
  submitIntakeForm(form: IntakeFormData): Promise<Business>;
  uploadAsset(file: File, type: 'product_image' | 'logo'): Promise<string>; // returns URL
  startLiveMode(businessId: string): LiveModeSession;
  getContextCompleteness(businessId: string): Promise<ContextCompleteness>;
}

interface LiveModeSession {
  sendMessage(message: string): Promise<AgentResponse>;
  getMemory(): Promise<BusinessMemory[]>;
  endSession(): void;
}

interface ContextCompleteness {
  score: number; // 0-100
  missing: string[]; // keys not yet collected
  sufficient: boolean; // true when score >= 70
}
```

**Responsibilities**:
- Validate and persist business intake form data
- Upload product images and logos to InsForge Storage
- Manage Live Mode conversation with Strategy Agent
- Track context completeness and guide user through missing fields
- Persist business memory key-value pairs

---

### Component 4: Campaign Generator

**Purpose**: Handles Screen 2 — generating campaign directions, packaging assets, and creating AI visual previews.

```typescript
interface CampaignGenerator {
  generateDirections(businessId: string): Promise<CampaignDirection[]>;
  selectDirection(campaignId: string, directionIndex: number): Promise<Campaign>;
  generateAssets(campaignId: string): Promise<CampaignAssets>;
  generateVisualPreview(campaignId: string): Promise<string>; // image URL
}

interface CampaignDirection {
  type: 'conversion-first' | 'brand-first' | 'test-first';
  title: string;
  description: string;
  recommended: boolean;
  recommendationReason?: string;
  whatIfSimulation: WhatIfEstimate;
}

interface WhatIfEstimate {
  estimatedReach: string;
  estimatedCTR: string;
  estimatedCPA: string;
  confidence: 'low' | 'medium' | 'high';
  assumptions: string[];
}
```

**Responsibilities**:
- Request Creative Agent to generate 2-3 campaign direction cards
- Mark one direction as "Recommended" with reasoning
- Generate what-if simulation estimates per direction
- Package final campaign assets (hook, caption, CTA, script, visual direction)
- Trigger Gemini 3 Pro image generation for mock ad visual
- Persist campaign record to database

---

### Component 5: Performance Analyzer

**Purpose**: Handles Screen 3 — displaying mocked metrics, requesting real AI diagnosis, and surfacing recommendations.

```typescript
interface PerformanceAnalyzer {
  getPerformanceSnapshot(campaignId: string): Promise<PerformanceSnapshot>;
  requestDiagnosis(campaignId: string): Promise<AIDiagnosis>;
  getRecommendations(campaignId: string): Promise<Recommendation[]>;
}

interface AIDiagnosis {
  whatsWorking: string[];
  funnelWeakness: string;
  explanation: string; // plain-English "why results look this way"
}

interface Recommendation {
  priority: 1 | 2 | 3;
  action: string;
  rationale: string;
  type: 'optimize' | 'expand' | 'test' | 'collaborate';
  partnerSuggestion?: PartnerSuggestion;
}

interface PartnerSuggestion {
  type: 'creator' | 'kol' | 'agency';
  reason: string;
}
```

**Responsibilities**:
- Load mocked performance data for MVP
- Send performance data + business context to Growth Agent for real diagnosis
- Parse and display actionable next-best-action recommendations
- Surface collaborator/partner suggestions when strategically relevant
- Feed diagnosis results back into business memory for future context

## Data Models

### Model 1: Business

```typescript
interface Business {
  id: string;                    // UUID, primary key
  user_id: string;               // FK to InsForge Auth user
  product_name: string;
  product_image: string | null;  // Storage URL
  logo: string | null;           // Storage URL
  price: number;
  product_description: string;
  website_url: string | null;
  social_profile_url: string | null;
  // AI-inferred fields (populated by Strategy Agent)
  business_category: string | null;
  target_audience: string | null;
  price_positioning: 'budget' | 'mid-range' | 'premium' | null;
  brand_tone: string | null;
  segment_type: 'A' | 'B' | 'C' | null; // A=first-time, B=experienced, C=scaling
  data_maturity: 'none' | 'basic' | 'advanced' | null;
  marketing_maturity: 'beginner' | 'intermediate' | 'advanced' | null;
  growth_mode: 'launch' | 'grow' | 'scale' | null;
  created_at: string;            // ISO timestamp
  updated_at: string;
}
```

**Validation Rules**:
- `product_name` is required, max 200 characters
- `price` must be a positive number
- `product_description` is required, max 2000 characters
- `user_id` must reference an authenticated user
- AI-inferred fields are nullable (populated asynchronously after intake)

### Model 2: BusinessMemory

```typescript
interface BusinessMemory {
  id: string;                    // UUID, primary key
  business_id: string;           // FK to businesses
  key: string;                   // e.g. 'preferred_channel', 'current_goal'
  value: string;                 // stored as text, parsed by agents
  source: 'user' | 'agent';     // who set this value
  created_at: string;
  updated_at: string;
}
```

**Validation Rules**:
- `key` must be unique per `business_id`
- `key` max 100 characters, `value` max 5000 characters
- `source` must be either 'user' or 'agent'
- Known keys: `preferred_channel`, `preferred_tone`, `current_goal`, `next_milestone`, `control_preference`, `top_priority_product`, `budget_mode`, `launch_date`, `competitor_inspiration`, `audience_notes`, `brand_voice_notes`

### Model 3: Campaign

```typescript
interface Campaign {
  id: string;                    // UUID, primary key
  business_id: string;           // FK to businesses
  campaign_directions: CampaignDirection[]; // JSON array of 2-3 directions
  selected_direction: number | null;        // index into campaign_directions
  caption: string | null;
  cta: string | null;
  hook: string | null;
  script: string | null;
  visual_direction: string | null;
  recommended_channel: string | null;
  suggested_audience: string | null;
  test_plan: string | null;
  generated_image_url: string | null;       // Gemini 3 Pro output
  what_if_simulation: WhatIfEstimate | null; // JSON for selected direction
  status: 'draft' | 'packaged' | 'launched';
  created_at: string;
  updated_at: string;
}
```

**Validation Rules**:
- `business_id` must reference an existing business owned by the current user
- `campaign_directions` must contain 2-3 items when populated
- `selected_direction` must be a valid index into `campaign_directions`
- `status` transitions: draft → packaged → launched

### Model 4: Performance

```typescript
interface Performance {
  id: string;                    // UUID, primary key
  campaign_id: string;           // FK to campaigns
  // Mocked metrics for MVP
  impressions: number;
  clicks: number;
  ctr: number;                   // clicks / impressions
  conversions: number;
  cpc: number;                   // cost per click
  cpa: number;                   // cost per acquisition
  channel_performance: Record<string, ChannelMetrics>; // JSON
  audience_performance: Record<string, AudienceMetrics>; // JSON
  // Real AI-generated fields
  ai_diagnosis: AIDiagnosis | null;       // JSON
  recommended_actions: Recommendation[];  // JSON array
  recommended_partner_type: string | null;
  created_at: string;
  updated_at: string;
}

interface ChannelMetrics {
  impressions: number;
  clicks: number;
  ctr: number;
  conversions: number;
}

interface AudienceMetrics {
  segment: string;
  impressions: number;
  clicks: number;
  conversionRate: number;
}
```

**Validation Rules**:
- `campaign_id` must reference an existing campaign
- Numeric metrics must be non-negative
- `ctr` must be between 0 and 1
- `ai_diagnosis` and `recommended_actions` are populated by Growth Agent calls

## Key Functions with Formal Specifications

### Function 1: submitIntakeForm()

```typescript
async function submitIntakeForm(
  form: IntakeFormData,
  userId: string
): Promise<{ data: Business | null; error: string | null }>
```

**Preconditions:**
- `userId` is a valid authenticated InsForge Auth user ID
- `form.product_name` is a non-empty string, length ≤ 200
- `form.price` is a positive number
- `form.product_description` is a non-empty string, length ≤ 2000
- If `form.product_image` is provided, it is a valid File object (image/*)
- If `form.logo` is provided, it is a valid File object (image/*)

**Postconditions:**
- On success: a new row exists in `businesses` table with `user_id = userId`
- On success: if files were provided, they are stored in InsForge Storage and URLs are saved
- On success: `data` contains the created Business record, `error` is null
- On failure: no database row is created, `data` is null, `error` contains descriptive message
- No mutation to the input `form` object

**Loop Invariants:** N/A

---

### Function 2: processLiveModeMessage()

```typescript
async function processLiveModeMessage(
  businessId: string,
  userMessage: string,
  conversationHistory: ChatMessage[]
): Promise<{
  agentReply: string;
  inferredFields: Partial<Business>;
  memoryUpdates: { key: string; value: string }[];
  contextCompleteness: ContextCompleteness;
}>
```

**Preconditions:**
- `businessId` references an existing business record owned by the current user
- `userMessage` is a non-empty string, length ≤ 5000
- `conversationHistory` is an ordered array of previous messages (may be empty)
- Strategy Agent system prompt is available and well-formed

**Postconditions:**
- `agentReply` is a non-empty string containing the Strategy Agent's response
- `inferredFields` contains only valid Business field keys with non-null values
- Each item in `memoryUpdates` has a non-empty `key` (≤ 100 chars) and `value` (≤ 5000 chars)
- `contextCompleteness.score` is between 0 and 100
- `contextCompleteness.sufficient` is true if and only if `score >= 70`
- All `memoryUpdates` are persisted to `business_memory` table
- All `inferredFields` are persisted to the `businesses` table
- Conversation history is not mutated

**Loop Invariants:** N/A

---

### Function 3: generateCampaignDirections()

```typescript
async function generateCampaignDirections(
  businessId: string
): Promise<{
  directions: CampaignDirection[];
  campaignId: string;
}>
```

**Preconditions:**
- `businessId` references a business with `contextCompleteness.sufficient === true`
- Business record has non-null `business_category`, `target_audience`, and `brand_tone`
- At least 3 business_memory entries exist for this business
- Creative Agent system prompt is available

**Postconditions:**
- `directions` contains exactly 2 or 3 CampaignDirection objects
- Exactly one direction has `recommended === true`
- The recommended direction has a non-empty `recommendationReason`
- Each direction has a valid `whatIfSimulation` with all fields populated
- A new campaign record is created in `campaigns` table with status 'draft'
- `campaignId` is the UUID of the created campaign record

**Loop Invariants:** N/A

---

### Function 4: generateVisualPreview()

```typescript
async function generateVisualPreview(
  campaignId: string
): Promise<{ imageUrl: string; error: string | null }>
```

**Preconditions:**
- `campaignId` references a campaign with `selected_direction !== null`
- Campaign has non-null `visual_direction` and `hook`
- The associated business has a non-null `product_name`

**Postconditions:**
- On success: `imageUrl` is a valid URL pointing to the generated image
- On success: the campaign record's `generated_image_url` is updated
- On success: the image is stored in InsForge Storage 'campaign-visuals' bucket
- On failure: `imageUrl` is empty string, `error` contains descriptive message
- The campaign's other fields are not mutated

**Loop Invariants:** N/A

---

### Function 5: requestPerformanceDiagnosis()

```typescript
async function requestPerformanceDiagnosis(
  campaignId: string
): Promise<{
  diagnosis: AIDiagnosis;
  recommendations: Recommendation[];
}>
```

**Preconditions:**
- `campaignId` references a campaign with status 'packaged' or 'launched'
- A performance record exists for this campaign with populated metrics
- Growth Agent system prompt is available
- Business memory is accessible for the campaign's business

**Postconditions:**
- `diagnosis.whatsWorking` is a non-empty array of strings
- `diagnosis.funnelWeakness` is a non-empty string
- `diagnosis.explanation` is a non-empty plain-English string
- `recommendations` contains 2-3 items, each with priority 1, 2, or 3
- Recommendations are sorted by priority ascending
- If any recommendation has `type === 'collaborate'`, it includes a `partnerSuggestion`
- The performance record is updated with `ai_diagnosis` and `recommended_actions`

**Loop Invariants:** N/A

## Algorithmic Pseudocode

### Algorithm 1: Business Intake + AI Understanding Pipeline

```typescript
// ALGORITHM: processBusinessIntake
// INPUT: form: IntakeFormData, userId: string
// OUTPUT: Business record with AI-inferred fields populated

async function processBusinessIntake(form: IntakeFormData, userId: string): Promise<Business> {
  // ASSERT: userId is authenticated
  // ASSERT: form passes validation

  // Step 1: Upload assets to storage
  let productImageUrl: string | null = null;
  let logoUrl: string | null = null;

  if (form.productImage) {
    const { data, error } = await insforge.storage
      .from('product-images')
      .upload(`${userId}/${Date.now()}-product`, form.productImage);
    // ASSERT: error === null after upload
    productImageUrl = data.publicUrl;
  }

  if (form.logo) {
    const { data, error } = await insforge.storage
      .from('logos')
      .upload(`${userId}/${Date.now()}-logo`, form.logo);
    logoUrl = data.publicUrl;
  }

  // Step 2: Insert business record
  const { data: business, error } = await insforge.from('businesses').insert([{
    user_id: userId,
    product_name: form.productName,
    product_image: productImageUrl,
    logo: logoUrl,
    price: form.price,
    product_description: form.productDescription,
    website_url: form.websiteUrl ?? null,
    social_profile_url: form.socialProfileUrl ?? null,
    segment_type: 'A', // MVP default: first-time marketer
  }]).select().single();

  // ASSERT: business !== null && error === null

  // Step 3: Trigger Strategy Agent for initial understanding
  const understanding = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [{
      role: 'user',
      content: `Analyze this business:\n${JSON.stringify({
        product_name: business.product_name,
        price: business.price,
        description: business.product_description,
        website: business.website_url,
        social: business.social_profile_url,
      })}`,
    }],
    context: { businessId: business.id },
  });

  // Step 4: Parse and persist inferred fields
  const inferred = JSON.parse(understanding.structured as string);
  // ASSERT: inferred contains business_category, target_audience, price_positioning, brand_tone

  const { error: updateError } = await insforge.from('businesses')
    .update({
      business_category: inferred.business_category,
      target_audience: inferred.target_audience,
      price_positioning: inferred.price_positioning,
      brand_tone: inferred.brand_tone,
      data_maturity: inferred.data_maturity ?? 'none',
      marketing_maturity: inferred.marketing_maturity ?? 'beginner',
      growth_mode: inferred.growth_mode ?? 'launch',
    })
    .eq('id', business.id);

  // ASSERT: updateError === null
  // POSTCONDITION: Business record has AI-inferred fields populated
  return { ...business, ...inferred };
}
```

**Preconditions:**
- User is authenticated with valid InsForge session
- Storage buckets 'product-images' and 'logos' exist
- Strategy Agent system prompt is configured

**Postconditions:**
- Business record exists in database with all form fields + AI-inferred fields
- Uploaded files are stored in InsForge Storage with public URLs
- Business is assigned segment_type 'A' (MVP default)

---

### Algorithm 2: Live Mode Conversation Loop

```typescript
// ALGORITHM: liveModeConversationLoop
// INPUT: businessId, user messages (streaming)
// OUTPUT: Updated business memory, context completeness

async function liveModeConversationLoop(
  businessId: string,
  userMessage: string,
  history: ChatMessage[]
): Promise<LiveModeResponse> {
  // Step 1: Load current business + memory context
  const { data: business } = await insforge.from('businesses')
    .select('*')
    .eq('id', businessId)
    .single();

  const { data: memories } = await insforge.from('business_memory')
    .select('*')
    .eq('business_id', businessId);

  // Step 2: Build context-aware prompt
  const contextSummary = memories.reduce((acc, m) => {
    acc[m.key] = m.value;
    return acc;
  }, {} as Record<string, string>);

  const REQUIRED_CONTEXT_KEYS = [
    'current_goal', 'preferred_channel', 'preferred_tone',
    'budget_mode', 'control_preference', 'top_priority_product',
  ];

  const missingKeys = REQUIRED_CONTEXT_KEYS.filter(k => !contextSummary[k]);

  // Step 3: Send to Strategy Agent with guided context collection
  const response = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [
      ...history,
      {
        role: 'system',
        content: `Current business context: ${JSON.stringify(contextSummary)}\n` +
          `Missing context keys to collect: ${missingKeys.join(', ')}\n` +
          `Guide the conversation to naturally collect missing information.`,
      },
      { role: 'user', content: userMessage },
    ],
    context: { businessId },
  });

  // Step 4: Extract and persist memory updates
  const parsed = JSON.parse(response.structured as string);
  // INVARIANT: Each memory update has a valid key from known keys list

  for (const update of parsed.memoryUpdates ?? []) {
    await insforge.from('business_memory').upsert([{
      business_id: businessId,
      key: update.key,
      value: update.value,
      source: 'agent',
    }], { onConflict: 'business_id,key' });
  }

  // Step 5: Calculate context completeness
  const updatedMemories = [...memories, ...(parsed.memoryUpdates ?? [])];
  const filledKeys = new Set(updatedMemories.map(m => m.key));
  const completenessScore = Math.round(
    (REQUIRED_CONTEXT_KEYS.filter(k => filledKeys.has(k)).length / REQUIRED_CONTEXT_KEYS.length) * 100
  );

  return {
    agentReply: parsed.reply,
    inferredFields: parsed.inferredFields ?? {},
    memoryUpdates: parsed.memoryUpdates ?? [],
    contextCompleteness: {
      score: completenessScore,
      missing: missingKeys.filter(k => !filledKeys.has(k)),
      sufficient: completenessScore >= 70,
    },
  };
}
```

**Preconditions:**
- Business record exists and is owned by current user
- Strategy Agent prompt includes instructions for guided context collection

**Postconditions:**
- Business memory is updated with any new key-value pairs extracted from conversation
- Context completeness score accurately reflects filled vs required keys
- Agent reply naturally guides user toward providing missing context

**Loop Invariants:**
- For the memory upsert loop: all previously upserted entries remain valid
- Each memory key is unique per business_id after upsert

---

### Algorithm 3: Campaign Direction Generation + Asset Packaging

```typescript
// ALGORITHM: generateAndPackageCampaign
// INPUT: businessId
// OUTPUT: Campaign with directions, assets, and AI-generated visual

async function generateAndPackageCampaign(businessId: string): Promise<Campaign> {
  // Step 1: Gather full business context
  const { data: business } = await insforge.from('businesses')
    .select('*').eq('id', businessId).single();
  const { data: memories } = await insforge.from('business_memory')
    .select('*').eq('business_id', businessId);

  const context = {
    business,
    memory: Object.fromEntries(memories.map(m => [m.key, m.value])),
  };

  // Step 2: Generate 2-3 campaign directions via Creative Agent
  const directionsResponse = await agentController.chat({
    role: CREATIVE_AGENT,
    messages: [{
      role: 'user',
      content: `Generate 2-3 campaign directions for this business.
        Include one recommended direction with reasoning.
        For each direction, provide what-if simulation estimates.
        Business context: ${JSON.stringify(context)}`,
    }],
    context: { businessId },
  });

  const directions: CampaignDirection[] = JSON.parse(directionsResponse.structured as string);
  // ASSERT: directions.length >= 2 && directions.length <= 3
  // ASSERT: directions.filter(d => d.recommended).length === 1

  // Step 3: Create draft campaign record
  const { data: campaign } = await insforge.from('campaigns').insert([{
    business_id: businessId,
    campaign_directions: directions,
    status: 'draft',
  }]).select().single();

  return campaign;
}

async function selectDirectionAndPackage(
  campaignId: string,
  directionIndex: number
): Promise<Campaign> {
  // Step 1: Load campaign and select direction
  const { data: campaign } = await insforge.from('campaigns')
    .select('*, businesses(*)').eq('id', campaignId).single();

  const selectedDirection = campaign.campaign_directions[directionIndex];
  // ASSERT: selectedDirection !== undefined

  // Step 2: Generate full asset package via Creative Agent
  const assetsResponse = await agentController.chat({
    role: CREATIVE_AGENT,
    messages: [{
      role: 'user',
      content: `Package campaign assets for direction: ${JSON.stringify(selectedDirection)}
        Business: ${JSON.stringify(campaign.businesses)}
        Generate: hook, caption, CTA, script, visual direction, channel, audience, test plan`,
    }],
    context: { businessId: campaign.business_id },
  });

  const assets = JSON.parse(assetsResponse.structured as string);

  // Step 3: Generate AI visual preview using Gemini 3 Pro
  const imagePrompt = `Create a professional ad visual for: ${campaign.businesses.product_name}. 
    Style: ${assets.visual_direction}. Hook: ${assets.hook}. Tone: ${campaign.businesses.brand_tone}`;

  const imageUrl = await agentController.generateImage(imagePrompt, 'gemini-3-pro');

  // Step 4: Upload generated image to storage
  const response = await fetch(imageUrl);
  const blob = await response.blob();
  const { data: stored } = await insforge.storage
    .from('campaign-visuals')
    .upload(`${campaignId}/preview.png`, blob);

  // Step 5: Update campaign with full package
  const { data: updated } = await insforge.from('campaigns')
    .update({
      selected_direction: directionIndex,
      caption: assets.caption,
      cta: assets.cta,
      hook: assets.hook,
      script: assets.script,
      visual_direction: assets.visual_direction,
      recommended_channel: assets.recommended_channel,
      suggested_audience: assets.suggested_audience,
      test_plan: assets.test_plan,
      generated_image_url: stored.publicUrl,
      what_if_simulation: selectedDirection.whatIfSimulation,
      status: 'packaged',
    })
    .eq('id', campaignId)
    .select()
    .single();

  // POSTCONDITION: Campaign status is 'packaged' with all asset fields populated
  return updated;
}
```

**Preconditions:**
- Business has sufficient context (completeness ≥ 70%)
- Creative Agent prompt includes instructions for direction generation and asset packaging
- InsForge Storage bucket 'campaign-visuals' exists
- Gemini 3 Pro model is available for image generation

**Postconditions:**
- Campaign record contains 2-3 directions with exactly one recommended
- Selected direction has full asset package (hook, caption, CTA, script, visual direction)
- AI-generated visual preview is stored and URL is persisted
- Campaign status transitions from 'draft' to 'packaged'

---

### Algorithm 4: Performance Diagnosis Pipeline

```typescript
// ALGORITHM: performanceDiagnosisPipeline
// INPUT: campaignId
// OUTPUT: AI diagnosis + prioritized recommendations

async function performanceDiagnosisPipeline(campaignId: string): Promise<{
  diagnosis: AIDiagnosis;
  recommendations: Recommendation[];
}> {
  // Step 1: Load campaign + business + memory + performance data
  const { data: campaign } = await insforge.from('campaigns')
    .select('*, businesses(*)')
    .eq('id', campaignId).single();

  const { data: memories } = await insforge.from('business_memory')
    .select('*').eq('business_id', campaign.business_id);

  const { data: performance } = await insforge.from('performance')
    .select('*').eq('campaign_id', campaignId).single();

  // ASSERT: performance !== null (mocked data should exist)

  // Step 2: Build comprehensive context for Growth Agent
  const diagnosisContext = {
    campaign: {
      hook: campaign.hook,
      caption: campaign.caption,
      cta: campaign.cta,
      channel: campaign.recommended_channel,
      audience: campaign.suggested_audience,
    },
    business: {
      name: campaign.businesses.product_name,
      category: campaign.businesses.business_category,
      audience: campaign.businesses.target_audience,
      tone: campaign.businesses.brand_tone,
    },
    memory: Object.fromEntries(memories.map(m => [m.key, m.value])),
    metrics: {
      impressions: performance.impressions,
      clicks: performance.clicks,
      ctr: performance.ctr,
      conversions: performance.conversions,
      cpc: performance.cpc,
      cpa: performance.cpa,
      channelPerformance: performance.channel_performance,
      audiencePerformance: performance.audience_performance,
    },
  };

  // Step 3: Request Growth Agent diagnosis
  const response = await agentController.chat({
    role: GROWTH_AGENT,
    messages: [{
      role: 'user',
      content: `Analyze this campaign's performance and provide:
        1. What's working well (list specific strengths)
        2. Where the funnel is weak (identify the bottleneck)
        3. Plain-English explanation of why results look this way
        4. 2-3 prioritized next-best-actions
        5. If relevant, suggest a collaborator type (creator/KOL/agency)
        
        Context: ${JSON.stringify(diagnosisContext)}`,
    }],
    context: { businessId: campaign.business_id },
  });

  const result = JSON.parse(response.structured as string);

  // ASSERT: result.diagnosis.whatsWorking.length > 0
  // ASSERT: result.recommendations.length >= 2 && result.recommendations.length <= 3

  // Step 4: Sort recommendations by priority
  const sortedRecs = result.recommendations.sort(
    (a: Recommendation, b: Recommendation) => a.priority - b.priority
  );

  // Step 5: Persist diagnosis to performance record
  await insforge.from('performance').update({
    ai_diagnosis: result.diagnosis,
    recommended_actions: sortedRecs,
    recommended_partner_type: sortedRecs.find(
      (r: Recommendation) => r.partnerSuggestion
    )?.partnerSuggestion?.type ?? null,
  }).eq('campaign_id', campaignId);

  // POSTCONDITION: Performance record updated with AI diagnosis and recommendations
  return { diagnosis: result.diagnosis, recommendations: sortedRecs };
}
```

**Preconditions:**
- Campaign exists with status 'packaged' or 'launched'
- Performance record exists with populated (mocked) metrics
- Growth Agent prompt includes instructions for plain-English diagnosis
- Business memory is accessible

**Postconditions:**
- Diagnosis contains non-empty whatsWorking, funnelWeakness, and explanation
- 2-3 recommendations returned, sorted by priority ascending
- Performance record updated with diagnosis and recommendations
- Partner suggestion included only when strategically relevant

## Example Usage

### Example 1: Complete Intake Flow

```typescript
// User fills out the intake form and submits
const form: IntakeFormData = {
  productName: 'Artisan Soy Candles',
  price: 28.99,
  productDescription: 'Hand-poured soy candles with essential oils, eco-friendly packaging',
  websiteUrl: 'https://example.com',
  socialProfileUrl: 'https://instagram.com/example',
  productImage: selectedImageFile, // File from input
  logo: selectedLogoFile,          // File from input
};

const business = await processBusinessIntake(form, currentUser.id);
// business.business_category → "Home & Lifestyle"
// business.target_audience → "Eco-conscious women 25-40"
// business.price_positioning → "mid-range"
// business.brand_tone → "warm, natural, mindful"
```

### Example 2: Live Mode Conversation

```typescript
// User chats with Strategy Agent to refine context
const response = await liveModeConversationLoop(
  business.id,
  "I want to focus on Instagram and keep things casual and friendly",
  conversationHistory
);

// response.agentReply → "Got it! Instagram with a casual tone is a great fit
//   for your candle brand. What's your main goal right now — driving first
//   sales, building brand awareness, or growing your follower base?"
// response.memoryUpdates → [
//   { key: 'preferred_channel', value: 'instagram' },
//   { key: 'preferred_tone', value: 'casual, friendly' }
// ]
// response.contextCompleteness → { score: 50, missing: ['current_goal', ...], sufficient: false }
```

### Example 3: Campaign Generation + Visual Preview

```typescript
// Generate campaign directions
const { directions, campaignId } = await generateAndPackageCampaign(business.id);
// directions[0] → { type: 'conversion-first', recommended: true, ... }
// directions[1] → { type: 'brand-first', recommended: false, ... }
// directions[2] → { type: 'test-first', recommended: false, ... }

// User selects the recommended direction
const campaign = await selectDirectionAndPackage(campaignId, 0);
// campaign.hook → "Your home deserves better than synthetic fragrance"
// campaign.caption → "Hand-poured with 100% soy wax and essential oils..."
// campaign.cta → "Shop the collection — free shipping on first order"
// campaign.generated_image_url → "https://7ejindf8.us-west.insforge.app/storage/..."
```

### Example 4: Performance Diagnosis

```typescript
// After campaign is packaged, get AI diagnosis on (mocked) performance
const { diagnosis, recommendations } = await performanceDiagnosisPipeline(campaignId);

// diagnosis.whatsWorking → ["Strong CTR on Instagram Stories", "CTA resonates with eco audience"]
// diagnosis.funnelWeakness → "Drop-off between click and conversion — landing page may need work"
// diagnosis.explanation → "Your ads are getting attention (good CTR) but visitors aren't
//   converting. This usually means the landing page doesn't match the ad promise."

// recommendations[0] → { priority: 1, action: "A/B test landing page headline", type: "optimize" }
// recommendations[1] → { priority: 2, action: "Add social proof to product page", type: "optimize" }
// recommendations[2] → { priority: 3, action: "Partner with eco-lifestyle micro-creator",
//   type: "collaborate", partnerSuggestion: { type: "creator", reason: "..." } }
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Auth Isolation

*For any* user U and any database record R (business, campaign, business_memory, or performance) where R belongs to a different user, querying as U shall return no data and mutations shall be denied.

**Validates: Requirements 2.1, 2.2, 2.3**

### Property 2: File Upload Validation

*For any* file provided for upload, the validator shall accept the file if and only if its type is one of image/jpeg, image/png, or image/webp AND its size is at most 5MB; all other files shall be rejected.

**Validates: Requirement 2.4**

### Property 3: Intake Form Validation

*For any* intake form submission, the validator shall accept the input if and only if product_name is non-empty and at most 200 characters, price is a positive number, and product_description is non-empty and at most 2000 characters; all invalid inputs shall be rejected with the form state preserved.

**Validates: Requirement 3.2**

### Property 4: Default Segment Assignment

*For any* newly created business record, the segment_type field shall be 'A'.

**Validates: Requirement 3.5**

### Property 5: Business Memory Uniqueness

*For any* business and any sequence of Business_Memory upserts, there shall be at most one record per (business_id, key) pair after all upserts complete.

**Validates: Requirements 4.2, 4.3**

### Property 6: Context Completeness Monotonicity

*For any* Live Mode session and any sequence of Business_Memory additions, the Context_Completeness score after each addition shall be greater than or equal to the score before that addition.

**Validates: Requirement 4.4**

### Property 7: Context Completeness Calculation

*For any* set of filled context keys, the Context_Completeness score shall equal (number of filled required keys / total required keys) × 100, and the sufficient flag shall be true if and only if the score is at least 70.

**Validates: Requirement 4.5**

### Property 8: AI-Inferred Field Enum Validation

*For any* AI-inferred business fields, price_positioning shall be one of 'budget', 'mid-range', or 'premium'; marketing_maturity shall be one of 'beginner', 'intermediate', or 'advanced'; and growth_mode shall be one of 'launch', 'grow', or 'scale'.

**Validates: Requirements 5.2, 5.3, 5.4**

### Property 9: Campaign Directions Structure

*For any* set of generated campaign directions, the array shall contain exactly 2 or 3 items, exactly one item shall have recommended set to true with a non-empty recommendationReason, and each item shall include a complete What_If_Simulation with non-empty estimatedReach, estimatedCTR, estimatedCPA, confidence, and assumptions.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 10: Context Sufficiency Guard

*For any* business with Context_Completeness score below 70, requesting campaign direction generation shall be rejected.

**Validates: Requirement 6.5**

### Property 11: Campaign Status Transition Ordering

*For any* campaign, status transitions shall follow the order draft → packaged → launched with no backward transitions permitted, and a campaign in 'packaged' status shall have all asset fields (caption, cta, hook, script, visual_direction, recommended_channel, suggested_audience) non-null.

**Validates: Requirements 7.2, 7.3, 7.4**

### Property 12: Performance Metrics Bounds

*For any* performance record, impressions, clicks, conversions, CPC, and CPA shall be non-negative, and CTR shall be between 0 and 1 inclusive.

**Validates: Requirement 9.2**

### Property 13: Diagnosis Completeness

*For any* AI diagnosis generated by the Growth Agent, the whatsWorking list shall be non-empty, funnelWeakness shall be a non-empty string, and explanation shall be a non-empty string.

**Validates: Requirement 10.1**

### Property 14: Recommendation Structure and Ordering

*For any* set of recommendations generated by the Growth Agent, there shall be 2 to 3 items, each with a priority in {1, 2, 3}, a non-empty action, a non-empty rationale, and a type in {optimize, expand, test, collaborate}; and the list shall be sorted by priority in ascending order.

**Validates: Requirements 11.1, 11.2**

### Property 15: Collaborate Recommendation Partner Requirement

*For any* recommendation with type 'collaborate', the recommendation shall include a Partner_Suggestion with a type in {creator, KOL, agency} and a non-empty reason.

**Validates: Requirement 11.3**

### Property 16: Agent Role Routing

*For any* AI request specifying an agent role, the Agent_Controller shall select the system prompt corresponding to that role: 'strategy' maps to Strategy Agent prompt, 'creative' maps to Creative Agent prompt, and 'growth' maps to Growth Agent prompt.

**Validates: Requirement 12.1**

## Error Handling

### Error Scenario 1: AI Agent Timeout / Failure

**Condition**: InsForge AI endpoint returns an error or times out during any agent call (Strategy, Creative, or Growth).
**Response**: Display a user-friendly message: "Our AI is taking a moment — please try again." Preserve all conversation history and form state so the user can retry without data loss.
**Recovery**: Retry the AI call up to 2 times with exponential backoff (1s, 3s). If all retries fail, log the error and surface a "Try again" button. No database state is corrupted because AI calls are read-only until their results are explicitly persisted.

### Error Scenario 2: File Upload Failure

**Condition**: InsForge Storage returns an error during product image or logo upload (network failure, file too large, invalid format).
**Response**: Show inline validation error on the specific file input. Allow the user to re-select and retry the upload. Do not block form submission for optional fields (logo).
**Recovery**: If product image upload fails, the business record is still created with `product_image: null`. The user can upload later from the business profile. File size limit: 5MB. Accepted formats: image/jpeg, image/png, image/webp.

### Error Scenario 3: Structured JSON Parse Failure

**Condition**: AI agent returns a response that cannot be parsed as valid JSON when structured output is expected (e.g., campaign directions, memory updates).
**Response**: Fall back to displaying the raw text response to the user. Log the parse error for debugging.
**Recovery**: Re-prompt the agent with an explicit instruction to return valid JSON. If the second attempt also fails, surface the raw response and allow the user to manually proceed (e.g., manually select campaign preferences).

### Error Scenario 4: Image Generation Failure

**Condition**: Gemini 3 Pro image generation fails or returns an unusable result.
**Response**: Display a placeholder visual with the campaign's text assets (hook, caption) styled as a text-based ad preview card.
**Recovery**: Offer a "Regenerate Visual" button. The campaign can still be packaged and launched without a generated image — the visual_direction text serves as a brief for manual creation.

### Error Scenario 5: Database Write Failure

**Condition**: InsForge PostgREST returns an error on INSERT or UPDATE (constraint violation, network error, auth token expired).
**Response**: Display a toast notification with the error. For auth token expiry, redirect to login. For constraint violations, show specific field-level errors.
**Recovery**: For network errors, retry once. For auth errors, refresh the session token and retry. For constraint violations, surface the issue to the user for correction. All writes use the `{data, error}` pattern — check `error` before proceeding.

## Testing Strategy

### Unit Testing Approach

- Test all data validation functions (form validation, memory key validation, metric bounds)
- Test context completeness calculation with various memory states
- Test campaign direction parsing and recommendation uniqueness assertion
- Test status transition guards (draft → packaged → launched, no backward)
- Mock InsForge SDK responses for isolated component testing
- Target: 80%+ coverage on business logic functions

### Property-Based Testing Approach

**Property Test Library**: fast-check

- **Context Completeness Monotonicity**: Generate random sequences of memory updates and verify score never decreases
- **Direction Recommendation Uniqueness**: Generate random arrays of 2-3 directions and verify exactly one is recommended after processing
- **Campaign Status Ordering**: Generate random sequences of status transitions and verify no backward transitions are accepted
- **Memory Key Uniqueness**: Generate random sequences of upserts and verify no duplicate keys per business
- **Metric Bounds**: Generate random performance metrics and verify all constraints (non-negative, CTR ∈ [0,1]) hold after normalization

### Integration Testing Approach

- Test full intake → understanding → Live Mode flow against InsForge sandbox
- Test campaign generation → direction selection → asset packaging → image generation pipeline
- Test performance data loading → AI diagnosis → recommendation persistence
- Test auth flow: register → login → create business → verify ownership isolation
- Test storage: upload → retrieve → verify URL accessibility
- Use InsForge test environment to avoid polluting production data

## Performance Considerations

- **AI Call Latency**: Agent calls may take 2-5 seconds. Use streaming responses where supported to show progressive output. Display skeleton loaders during AI processing.
- **Image Generation**: Gemini 3 Pro image generation may take 5-15 seconds. Show a progress indicator and generate the image asynchronously after the text assets are displayed.
- **Database Queries**: All queries filter by `user_id` or `business_id` with indexed foreign keys. No full table scans expected at MVP scale.
- **Bundle Size**: Use React lazy loading for Screen 2 and Screen 3 components since users progress linearly. Tailwind CSS 3.4 purging keeps CSS minimal.
- **Memory Management**: Conversation history is kept in React state (not persisted to DB for MVP). Cap at 50 messages per session to prevent unbounded growth.

## Security Considerations

- **Row-Level Security**: All database tables must have RLS policies ensuring users can only access their own data (`user_id = auth.uid()` or via business ownership chain).
- **API Key Protection**: InsForge anon key is exposed in the client (by design for BaaS), but RLS policies prevent unauthorized data access. No secret keys in frontend code.
- **File Upload Validation**: Validate file type (image/*) and size (≤ 5MB) on both client and storage bucket policy. Sanitize filenames to prevent path traversal.
- **AI Prompt Injection**: Agent system prompts are server-defined constants. User input is passed as user messages, never interpolated into system prompts. Structured output parsing uses try/catch to handle malformed responses.
- **Auth Token Handling**: InsForge SDK manages JWT tokens automatically. Session refresh is handled by the SDK. No manual token storage in localStorage beyond what the SDK manages.
- **Input Sanitization**: All user-provided text (product name, description, chat messages) is sanitized before display to prevent XSS. React's default escaping handles most cases.

## Dependencies

| Dependency | Version | Purpose |
|---|---|---|
| `react` | ^18.x | UI framework |
| `react-dom` | ^18.x | React DOM renderer |
| `vite` | ^5.x | Build tool and dev server |
| `tailwindcss` | 3.4.x | Utility-first CSS (NOT v4) |
| `@insforge/sdk` | latest | InsForge BaaS client (auth, DB, storage, AI) |
| `react-router-dom` | ^6.x | Client-side routing between 3 screens |
| `fast-check` | ^3.x | Property-based testing library |
| `vitest` | ^1.x | Unit test runner |
| `@testing-library/react` | ^14.x | React component testing utilities |
