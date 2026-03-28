# Design Document: AdPilot AI

## Overview

AdPilot AI is a desktop-first web workspace (React + Vite + Tailwind CSS 3.4) that enables SMB owners with zero marketing knowledge to launch and optimize ad campaigns through AI-guided workflows. The application is powered by three internal agent roles — Strategy, Creative, and Growth — each implemented as distinct system prompts hitting a single InsForge AI endpoint. These agents collaboratively research the user's business, generate campaign packages with AI-created visuals, and provide plain-English performance diagnosis with actionable next steps.

The system follows a three-screen architecture: (1) Onboarding Chat — a full-screen conversational intake where the Strategy Agent gathers business context through natural dialogue (no forms), (2) Workspace — a split-layout screen with a single continuous chat (left) and an interactive output panel (right), and (3) War Room — a full-screen multi-agent debate view triggered when the user is ready to finalize their campaign strategy. The chat on Screen 2 is always a single conversation with the Strategy Agent — there is no mode switching. The Live Agent is a small corner badge that shows unprocessed research findings without interrupting the chat flow. All backend operations use the InsForge BaaS platform (PostgreSQL via PostgREST, Auth, Storage, AI, Functions) accessed through the TypeScript SDK. For MVP, performance data is mocked while AI diagnosis calls are real, Live Agent research is simulated via pre-populated data, and the personalization engine defaults to Segment A (first-time marketer).

The key architectural decisions: (1) No forms — all user intake is conversational. (2) The output panel is interactive — users can click, highlight, comment on elements, and those annotations flow back into the chat as structured references. (3) War Room is a separate full-screen experience, not a chat mode. (4) Live Agent is a non-intrusive corner badge, not a chat mode. This keeps the chat simple — one continuous conversation — while providing rich interactive output and a dedicated space for multi-agent debate.

## Architecture

The application follows a client-heavy architecture where the React frontend orchestrates all agent interactions, database operations, and storage management through the InsForge SDK. There is no custom backend server — InsForge BaaS handles auth, database, storage, AI, and serverless functions. A scheduled InsForge serverless function powers the Live Agent research pipeline.

```mermaid
graph TD
    subgraph "Frontend — React + Vite + Tailwind 3.4"
        S1[Screen 1: Onboarding Chat — Full Screen]
        S2[Screen 2: Workspace — Split Layout]
        S2L[Left Panel: Single Chat — Strategy Agent]
        S2R[Right Panel: Interactive Output]
        S3[Screen 3: War Room — Full Screen]
        LAB[Live Agent Badge — Corner Indicator]
        SM[State Management — React Context + Hooks]
        AC[Agent Controller]
        CC[Context Capture Engine]
        IOP[Interactive Output Panel]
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
        FN[InsForge Functions — Live Agent]
    end

    S1 --> SM
    S2 --> S2L
    S2 --> S2R
    S2R --> IOP
    S3 --> SM
    LAB --> S2R
    S2L --> SM
    S2R --> SM
    SM --> AC
    SM --> CC
    SM --> SDK
    AC --> SDK
    CC --> SDK

    SDK --> AUTH
    SDK --> DB
    SDK --> STORE
    SDK --> AI
    SDK --> FN

    AC -- "system prompt" --> SA
    AC -- "system prompt" --> CA
    AC -- "system prompt" --> GA

    SA --> AI
    CA --> AI
    GA --> AI

    FN -- "scheduled research" --> AI
    FN -- "store findings" --> DB
```

### Screen Architecture

```mermaid
graph LR
    subgraph "Screen 1 — Onboarding Chat"
        OC[Full-Screen Chat Interface]
        WIK[What I Know Indicator]
        CTX[Context Completeness Tracker]
    end

    subgraph "Screen 2 — Workspace"
        subgraph "Left Panel — Single Chat"
            SC[Strategy Agent Conversation]
        end
        subgraph "Right Panel — Interactive Output"
            DC[Direction Cards — Clickable]
            CP[Campaign Package — Annotatable]
            IMG[AI-Generated Images]
            PERF[Performance Dashboard — Selectable Metrics]
            DX[AI Diagnosis + NBA]
            RF[Research Feed — from Live Agent Badge]
            WRS[War Room Summary — returned from Screen 3]
        end
        subgraph "Corner Badge"
            LAB[Live Agent Badge — Notification Count]
        end
    end

    subgraph "Screen 3 — War Room"
        WR_SA[Strategy Agent Column]
        WR_CA[Creative Agent Column]
        WR_GA[Growth Agent Column]
        WR_IN[User Input Area]
        WR_END[End Debate → Summary]
    end

    OC -- "completeness >= 70%" --> SC
    LAB -- "click to expand" --> RF
    SC -- "user triggers finalize" --> WR_SA
    WR_END -- "summary pushed back" --> DC
```

### Request Flow — Onboarding Chat

```mermaid
sequenceDiagram
    participant U as User
    participant UI as Onboarding Chat
    participant CC as Context Capture
    participant AC as Agent Controller
    participant SDK as InsForge SDK
    participant AI as InsForge AI
    participant DB as PostgreSQL
    participant S as Storage

    Note over U,S: Screen 1 — Conversational Intake (No Forms)
    U->>UI: Types message / pastes URL / drops file
    UI->>CC: Process input (text, URL, file)
    CC->>CC: Detect input type

    alt URL pasted
        CC->>CC: Extract URL content summary
        CC->>AC: Send URL analysis request
        AC->>SDK: AI chat (Strategy Agent + URL content)
        SDK->>AI: POST /ai/chat/completions
        AI-->>SDK: Extracted business info from URL
    end

    alt File dropped
        CC->>SDK: Upload file to storage
        SDK->>S: store file
        S-->>SDK: file URL
        CC->>AC: Send file context to agent
    end

    AC->>SDK: AI chat (Strategy Agent prompt + conversation + context)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Agent reply + structured extractions
    SDK-->>AC: response

    AC->>SDK: Upsert business record (create on first message)
    SDK->>DB: INSERT/UPDATE businesses
    AC->>SDK: Upsert business_memory entries
    SDK->>DB: INSERT/UPDATE business_memory
    AC-->>UI: Agent reply + updated "What I Know" indicator
    UI-->>U: Display response + context completeness

    Note over U,UI: When completeness >= 70%, show transition prompt
    U->>UI: Transitions to Workspace
```

### Request Flow — Workspace Chat + Interactive Output

```mermaid
sequenceDiagram
    participant U as User
    participant Chat as Left Panel Chat
    participant Out as Right Panel — Interactive Output
    participant AC as Agent Controller
    participant SDK as InsForge SDK
    participant AI as InsForge AI
    participant DB as PostgreSQL
    participant S as Storage

    Note over U,S: Screen 2 — Single Chat: Campaign Workflow
    U->>Chat: Asks for campaign directions
    Chat->>AC: Request campaign directions
    AC->>SDK: AI chat (Creative Agent prompt + full context)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: 2-3 direction cards + recommendation
    AC-->>Chat: Conversational summary
    AC-->>Out: Render clickable direction cards with what-if estimates

    U->>Out: Clicks CTR metric on a card, adds comment "this seems low"
    Out->>Chat: Inject structured reference: "[Re: CTR 3.2%] this seems low"
    Chat->>AC: Process reference + comment
    AC->>SDK: AI chat (Strategy Agent + reference context)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Explanation of the metric
    AC-->>Chat: Agent response addressing the comment

    U->>Chat: Selects a direction via chat
    Chat->>AC: Request asset generation
    AC->>SDK: AI chat (Creative Agent — asset packaging)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: hook, caption, CTA, script, visual direction
    AC->>SDK: AI image generation (Gemini 3 Pro)
    SDK->>AI: POST /ai/images/generations
    AI-->>SDK: generated image URL
    AC->>SDK: Insert/update campaign record
    SDK->>DB: INSERT/UPDATE campaigns
    AC-->>Chat: Conversational confirmation
    AC-->>Out: Render interactive campaign package + AI visual preview

    U->>Chat: Asks about performance
    Chat->>AC: Request performance diagnosis
    AC->>SDK: Fetch mocked performance data
    SDK->>DB: SELECT FROM performance
    DB-->>SDK: metrics
    AC->>SDK: AI chat (Growth Agent + perf data)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: diagnosis + recommendations
    AC-->>Chat: Plain-English diagnosis
    AC-->>Out: Render performance dashboard + selectable NBA cards
```

### Request Flow — War Room (Screen 3 — Full Screen)

```mermaid
sequenceDiagram
    participant U as User
    participant WS as Screen 2 Workspace
    participant WR as Screen 3 War Room
    participant AC as Agent Controller
    participant SDK as InsForge SDK
    participant AI as InsForge AI

    Note over U,AI: User triggers War Room from Screen 2
    U->>WS: "I'm ready to finalize" / clicks War Room trigger
    WS->>WR: Navigate to full-screen War Room with business context

    Note over WR,AI: Three-Column Debate Layout
    WR->>AC: Initialize debate (topic + business context)

    AC->>SDK: AI chat (Strategy Agent — opening position)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Strategy Agent's argument
    AC-->>WR: Display in Strategy Agent column

    AC->>SDK: AI chat (Creative Agent — response to Strategy)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Creative Agent's counter/addition
    AC-->>WR: Display in Creative Agent column

    AC->>SDK: AI chat (Growth Agent — response to both)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Growth Agent's perspective
    AC-->>WR: Display in Growth Agent column

    U->>WR: Interjects via bottom input area
    AC->>SDK: AI chat (next agent — incorporating user input)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Revised position
    AC-->>WR: Update agent's column

    U->>WR: Clicks "End Debate"
    AC->>SDK: AI chat (Strategy Agent — generate summary)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Final summary + deliverables
    AC-->>WR: Display final summary
    WR->>WS: Push summary to Screen 2 output panel
    U->>WR: Returns to Screen 2 Workspace
```

### Request Flow — Live Agent Badge (Screen 2 — Corner Indicator)

```mermaid
sequenceDiagram
    participant FN as InsForge Function (Scheduled)
    participant AI as InsForge AI
    participant DB as PostgreSQL
    participant U as User
    participant LAB as Live Agent Badge
    participant Chat as Left Panel Chat
    participant Out as Right Panel Output
    participant SDK as InsForge SDK

    Note over FN,DB: Background — Scheduled Research (every 6-12h, pre-populated for MVP)
    FN->>DB: Load business context + competitor list
    DB-->>FN: business data + keywords
    FN->>AI: Search + summarize findings (Strategy Agent)
    AI-->>FN: Summarized research items
    FN->>DB: INSERT INTO research_feed
    FN->>DB: Flag urgent items

    Note over U,Out: User on Screen 2 — Badge Shows Notification Count
    SDK->>DB: Periodic check: SELECT COUNT FROM research_feed WHERE processed = false
    DB-->>SDK: count
    SDK-->>LAB: Update badge count (e.g., "3 new")

    U->>LAB: Clicks badge
    LAB->>SDK: Fetch unprocessed research_feed items
    SDK->>DB: SELECT FROM research_feed WHERE processed = false
    DB-->>SDK: research findings
    SDK-->>Out: Render research feed cards in output panel

    U->>Out: Clicks a specific finding
    Out->>Chat: Inject structured reference: "[Re: Finding Title] user question"
    Chat->>SDK: AI chat (Strategy Agent + finding context)
    SDK->>AI: POST /ai/chat/completions
    AI-->>SDK: Detailed analysis
    Chat-->>U: Agent explanation in chat
    SDK->>DB: UPDATE research_feed SET processed = true

    Note over U,Chat: User can also trigger refresh via chat
    U->>Chat: "check what's new with competitors"
    Chat->>SDK: Fetch latest research_feed
    SDK->>DB: SELECT FROM research_feed WHERE processed = false
    DB-->>SDK: findings
    SDK-->>Out: Render updated research feed in output panel
```

## Components and Interfaces

### Component 1: InsForge SDK Client

**Purpose**: Singleton client instance for all backend communication — auth, database, storage, AI, and functions.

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
- Expose typed methods for DB, Auth, Storage, AI, Functions

---

### Component 2: Agent Controller

**Purpose**: Orchestrates all AI interactions by selecting the correct system prompt (Strategy, Creative, or Growth), managing conversation context, and coordinating multi-agent debates in the War Room (Screen 3).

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
  structured?: Record<string, unknown>;
  tokensUsed: number;
}

interface WarRoomTurn {
  agent: AgentRole['name'];
  content: string;
  timestamp: string;
}

interface WarRoomDebate {
  topic: string;
  turns: WarRoomTurn[];
  userInterjections: ChatMessage[];
  summary: string | null;
  actionableOutputs: Record<string, unknown>[];
}

interface AgentController {
  chat(request: AgentRequest): Promise<AgentResponse>;
  generateImage(prompt: string, model?: string): Promise<string>;
  runWarRoomDebate(topic: string, context: BusinessContext): AsyncGenerator<WarRoomTurn>;
  injectUserInterjection(debate: WarRoomDebate, message: string): Promise<WarRoomTurn>;
}
```

**Responsibilities**:
- Route requests to the correct agent role via system prompt selection
- Inject business context and memory into every AI call
- Parse structured JSON responses from agents
- Handle AI image generation for campaign visuals
- Manage conversation history per session
- Orchestrate sequential War Room debates (Strategy → Creative → Growth → repeat)
- Allow user interjections mid-debate that get incorporated into subsequent agent turns

---

### Component 3: Context Capture Engine

**Purpose**: Processes all forms of user input during conversation — typed text, pasted URLs, dropped files, pasted meeting notes — and extracts structured business data.

```typescript
type InputType = 'text' | 'url' | 'file' | 'meeting_notes';

interface CapturedInput {
  type: InputType;
  raw: string | File;
  extracted: Record<string, string> | null;
  fileUrl: string | null;
}

interface ContextCaptureEngine {
  detectInputType(input: string | File): InputType;
  processUrl(url: string): Promise<CapturedInput>;
  processFile(file: File, businessId: string): Promise<CapturedInput>;
  processMeetingNotes(text: string): Promise<CapturedInput>;
  processText(text: string): CapturedInput;
}
```

**Responsibilities**:
- Detect whether user input is a URL, file, meeting notes, or plain text
- Analyze pasted URLs by extracting page content summary for the agent
- Upload dropped files to InsForge Storage and pass context to the agent
- Extract structured data from meeting notes (goals, budgets, timelines)
- Feed all captured context into the Strategy Agent for business record population

---

### Component 4: Onboarding Chat Manager (Screen 1)

**Purpose**: Manages the full-screen conversational intake on Screen 1 — no forms, pure chat. The Strategy Agent greets the user and gathers business context through natural conversation.

```typescript
interface OnboardingChatManager {
  startConversation(userId: string): Promise<OnboardingSession>;
  sendMessage(session: OnboardingSession, input: string | File): Promise<OnboardingResponse>;
  getContextCompleteness(businessId: string): Promise<ContextCompleteness>;
  transitionToWorkspace(businessId: string): Promise<void>;
}

interface OnboardingSession {
  businessId: string;
  conversationHistory: ChatMessage[];
  contextCompleteness: ContextCompleteness;
}

interface OnboardingResponse {
  agentReply: string;
  inferredFields: Partial<Business>;
  memoryUpdates: { key: string; value: string }[];
  contextCompleteness: ContextCompleteness;
  capturedInputs: CapturedInput[];
}

interface ContextCompleteness {
  score: number;       // 0-100
  missing: string[];   // keys not yet collected
  sufficient: boolean; // true when score >= 70
  knownFields: Record<string, string>; // "What I Know" display data
}
```

**Responsibilities**:
- Initialize conversation with Strategy Agent greeting
- Create business record on first meaningful extraction (no upfront form)
- Process all input types via Context Capture Engine
- Track "What I Know" indicator showing gathered context
- Gate transition to Screen 2 on completeness >= 70%
- Carry conversation history forward to Screen 2

---

### Component 5: Workspace Chat Manager (Screen 2 — Left Panel)

**Purpose**: Manages the left-panel chat on Screen 2 — a single continuous conversation with the Strategy Agent. No mode switching. The chat is the command center: user asks for things, the output panel responds.

```typescript
interface WorkspaceChatManager {
  sendMessage(message: string | File): Promise<ChatResponse>;
  getConversationHistory(): ChatMessage[];
  requestCampaignDirections(businessId: string): Promise<ChatResponse>;
  requestPerformanceDiagnosis(campaignId: string): Promise<ChatResponse>;
  discussOutputReference(reference: OutputReference): Promise<ChatResponse>;
  triggerWarRoom(topic: string): void; // navigates to Screen 3
}

interface ChatResponse {
  agentReply: string;
  outputPanelUpdate: OutputPanelContent | null;
}

interface OutputReference {
  elementType: string;       // e.g., 'metric', 'direction-card', 'finding'
  elementId: string;
  selectedText?: string;     // highlighted portion
  userComment: string;       // user's annotation
  formattedRef: string;      // e.g., "[Re: CTR 3.2%] this seems low"
}
```

**Responsibilities**:
- Maintain a single continuous conversation with the Strategy Agent
- Process all user requests (campaign generation, performance diagnosis, general questions)
- Accept structured references from the interactive output panel (user clicks + comments)
- Signal the right panel what content to render based on conversation output
- Provide a trigger to navigate to Screen 3 (War Room) when user is ready to finalize

---

### Component 5b: Live Agent Badge (Screen 2 — Upper Corner)

**Purpose**: Small pulsing indicator in the upper-right corner of Screen 2 that shows the count of unprocessed research findings. Does NOT interrupt the chat flow.

```typescript
interface LiveAgentBadge {
  unprocessedCount: number;
  isExpanded: boolean;
  fetchUnprocessedCount(businessId: string): Promise<number>;
  expandFindings(businessId: string): Promise<ResearchFeed[]>;
  collapse(): void;
  onFindingClick(finding: ResearchFeed): OutputReference; // injects into chat
  triggerRefresh(businessId: string): Promise<ResearchFeed[]>;
}
```

**Responsibilities**:
- Display notification count (e.g., "3 new") as a small badge in the upper-right corner
- Pulse/animate when new findings arrive
- On click: expand findings in the right output panel (does NOT change the chat)
- Allow user to click individual findings to discuss them in chat (creates an OutputReference)
- Support manual refresh via chat command ("check what's new with competitors")
- Research runs periodically (every 6-12 hours in production, pre-populated for MVP)

---

### Component 5c: War Room Manager (Screen 3 — Full Screen)

**Purpose**: Manages the full-screen War Room experience. Separate screen from the Workspace, triggered when the user is ready to finalize their campaign strategy.

```typescript
interface WarRoomManager {
  startDebate(topic: string, context: BusinessContext): Promise<void>;
  getDebateTranscript(): WarRoomTurn[];
  interject(message: string): Promise<WarRoomTurn>;
  endDebate(): Promise<WarRoomSummary>;
  pushSummaryToWorkspace(summary: WarRoomSummary): void;
}

interface WarRoomLayout {
  strategyColumn: WarRoomTurn[];
  creativeColumn: WarRoomTurn[];
  growthColumn: WarRoomTurn[];
  userInputArea: string;
}

interface WarRoomSummary {
  topic: string;
  keyArguments: { agent: string; position: string }[];
  consensus: string | null;
  actionableOutputs: Record<string, unknown>[];
  recommendations: string[];
}
```

**Responsibilities**:
- Render three-column (or round-table) layout — one area per agent (Strategy, Creative, Growth)
- Display the debate visually with each agent's response in their dedicated area
- Accept user interjections via an input area at the bottom
- "End Debate" produces a final summary/deliverable
- Push summary back to Screen 2's output panel when user returns to Workspace

---

### Component 6: Interactive Output Panel (Screen 2 — Right Panel)

**Purpose**: Renders interactive content based on chat interactions. Each output element is clickable, highlightable, and commentable. User annotations flow back into the chat as structured references. Content only changes when the user explicitly requests it via chat or clicking — no auto-updates from live agent findings.

```typescript
type OutputContentType =
  | 'direction-cards'
  | 'campaign-package'
  | 'ai-image'
  | 'performance-dashboard'
  | 'diagnosis-nba'
  | 'research-feed'
  | 'war-room-summary'
  | 'empty';

interface OutputPanelContent {
  type: OutputContentType;
  data: unknown;
}

interface InteractiveOutputPanel {
  currentContent: OutputPanelContent;
  renderContent(content: OutputPanelContent): void;
  clearContent(): void;
  // Interactive features
  onElementClick(elementId: string, elementType: string): void;
  onTextHighlight(elementId: string, selectedText: string): void;
  onAddComment(elementId: string, comment: string): OutputReference;
  getActiveAnnotations(): OutputAnnotation[];
}

interface OutputAnnotation {
  elementId: string;
  elementType: string;
  selectedText?: string;
  comment: string;
  timestamp: string;
}

// Specific output data shapes
interface DirectionCardsOutput {
  type: 'direction-cards';
  data: {
    directions: CampaignDirection[];
    businessName: string;
  };
}

interface CampaignPackageOutput {
  type: 'campaign-package';
  data: {
    campaign: Campaign;
    imageUrl: string | null;
  };
}

interface PerformanceDashboardOutput {
  type: 'performance-dashboard';
  data: {
    metrics: Performance;
    diagnosis: AIDiagnosis | null;
    recommendations: Recommendation[];
  };
}

interface ResearchFeedOutput {
  type: 'research-feed';
  data: {
    findings: ResearchFeed[];
    summary: string;
  };
}

interface WarRoomSummaryOutput {
  type: 'war-room-summary';
  data: WarRoomSummary;
}
```

**Responsibilities**:
- Render campaign direction cards (2-3 with one recommended, what-if estimates) — each card is clickable
- Render campaign package (hook, caption, CTA, script, visual direction, channel, audience, test plan) — each element is annotatable
- Display AI-generated images (Gemini 3 Pro visual previews)
- Render performance metrics dashboard (mocked data) — metrics are selectable for discussion
- Display AI diagnosis and next-best-action recommendation cards
- Show research feed findings when user clicks the Live Agent badge
- Render War Room debate summary pushed back from Screen 3
- Handle empty/loading states gracefully
- Support click → highlight → comment → inject into chat workflow for all output elements
- Content only updates when user explicitly requests it (via chat or clicking) — no auto-updates

---

### Component 7: Campaign Generator

**Purpose**: Handles campaign direction generation, asset packaging, and AI visual preview creation. Triggered from the Workspace chat.

```typescript
interface CampaignGenerator {
  generateDirections(businessId: string): Promise<CampaignDirection[]>;
  selectDirection(campaignId: string, directionIndex: number): Promise<Campaign>;
  generateAssets(campaignId: string): Promise<CampaignAssets>;
  generateVisualPreview(campaignId: string): Promise<string>;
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

### Component 8: Performance Analyzer

**Purpose**: Handles performance display and AI diagnosis. Renders in the interactive output panel when triggered from the Workspace chat.

```typescript
interface PerformanceAnalyzer {
  getPerformanceSnapshot(campaignId: string): Promise<PerformanceSnapshot>;
  requestDiagnosis(campaignId: string): Promise<AIDiagnosis>;
  getRecommendations(campaignId: string): Promise<Recommendation[]>;
}

interface AIDiagnosis {
  whatsWorking: string[];
  funnelWeakness: string;
  explanation: string;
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

---

### Component 9: Live Agent Research Service

**Purpose**: Manages the background research pipeline and surfaces findings to the user. For hackathon MVP, research_feed data is pre-populated.

```typescript
interface LiveAgentService {
  fetchFindings(businessId: string, onlyUnprocessed?: boolean): Promise<ResearchFeed[]>;
  generateAwayBriefing(findings: ResearchFeed[]): Promise<string>;
  markProcessed(findingIds: string[]): Promise<void>;
  addUserContext(businessId: string, context: string): Promise<void>;
}
```

**Responsibilities**:
- Query research_feed table for unprocessed findings
- Generate "While you were away" briefing from Strategy Agent
- Mark findings as processed after user reviews them
- Accept new user context that enriches future research cycles
- For MVP: work with pre-populated research_feed data

## Data Models

### Model 1: Business

```typescript
interface Business {
  id: string;                    // UUID, primary key
  user_id: string;               // FK to InsForge Auth user
  product_name: string;
  product_image: string | null;  // Storage URL
  logo: string | null;           // Storage URL
  price: number | null;          // nullable — extracted from conversation
  product_description: string | null; // nullable — built up from conversation
  website_url: string | null;
  social_profile_url: string | null;
  // AI-inferred fields (populated by Strategy Agent from conversation)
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
- `product_name` is required once extracted, max 200 characters
- `price` must be a positive number when present
- `product_description` max 2000 characters when present
- `user_id` must reference an authenticated user
- AI-inferred fields are nullable (populated progressively from conversation)
- Business record is created on first meaningful extraction from chat (not from a form)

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
- Known keys: `preferred_channel`, `preferred_tone`, `current_goal`, `next_milestone`, `control_preference`, `top_priority_product`, `budget_mode`, `launch_date`, `competitor_inspiration`, `audience_notes`, `brand_voice_notes`, `competitor_list`, `research_keywords`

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

### Model 5: ResearchFeed (NEW)

```typescript
interface ResearchFeed {
  id: string;                    // UUID, primary key
  business_id: string;           // FK to businesses
  type: 'competitor' | 'market' | 'trend' | 'news';
  title: string;
  summary: string;
  source_url: string | null;
  relevance_score: number;       // 0-100
  is_urgent: boolean;
  processed: boolean;            // whether agent has incorporated this into recommendations
  created_at: string;
}
```

**Validation Rules**:
- `business_id` must reference an existing business owned by the current user
- `type` must be one of 'competitor', 'market', 'trend', 'news'
- `title` is required, max 500 characters
- `summary` is required, max 5000 characters
- `relevance_score` must be between 0 and 100 inclusive
- `is_urgent` defaults to false
- `processed` defaults to false
- For MVP: pre-populated with simulated research data per business

## Key Functions with Formal Specifications

### Function 1: processOnboardingMessage()

```typescript
async function processOnboardingMessage(
  userId: string,
  input: string | File,
  session: OnboardingSession
): Promise<OnboardingResponse>
```

**Preconditions:**
- `userId` is a valid authenticated InsForge Auth user ID
- `input` is a non-empty string (length ≤ 5000) or a valid File object
- `session` contains valid conversation history (may be empty on first message)
- Strategy Agent system prompt is available and well-formed

**Postconditions:**
- `agentReply` is a non-empty string containing the Strategy Agent's response
- If this is the first meaningful extraction, a business record is created in the database
- `inferredFields` contains only valid Business field keys with non-null values
- Each item in `memoryUpdates` has a non-empty `key` (≤ 100 chars) and `value` (≤ 5000 chars)
- `contextCompleteness.score` is between 0 and 100
- `contextCompleteness.sufficient` is true if and only if `score >= 70`
- All `memoryUpdates` are persisted to `business_memory` table
- All `inferredFields` are persisted to the `businesses` table
- If input is a File, it is uploaded to InsForge Storage
- If input is a URL, the page content is analyzed by the agent
- Conversation history is not mutated

**Loop Invariants:** N/A

---

### Function 2: runWarRoomDebate()

```typescript
async function* runWarRoomDebate(
  topic: string,
  context: BusinessContext
): AsyncGenerator<WarRoomTurn>
```

**Preconditions:**
- `topic` is a non-empty string describing the debate subject
- `context` contains a valid business record with sufficient context (completeness >= 70%)
- All three agent system prompts (Strategy, Creative, Growth) are available
- No other War Room debate is currently active for this session

**Postconditions:**
- Yields WarRoomTurn objects in sequence: Strategy → Creative → Growth
- Each turn's `content` is a non-empty string
- Each turn includes the full transcript of previous turns in its prompt
- The debate can be extended by additional rounds via user interjection
- When ended, produces a WarRoomSummary with actionable outputs

**Loop Invariants:**
- At each yield point, all previously yielded turns remain in the debate transcript
- Each agent's prompt includes the complete transcript of all prior turns + user interjections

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

---

### Function 6: fetchLiveAgentBriefing()

```typescript
async function fetchLiveAgentBriefing(
  businessId: string
): Promise<{
  findings: ResearchFeed[];
  briefing: string;
  urgentCount: number;
}>
```

**Preconditions:**
- `businessId` references an existing business owned by the current user
- Strategy Agent system prompt is available
- research_feed table is accessible

**Postconditions:**
- `findings` contains all unprocessed research_feed entries for this business, sorted by relevance_score descending
- `briefing` is a non-empty string summarizing the findings in conversational tone
- `urgentCount` equals the count of findings where `is_urgent === true`
- If no unprocessed findings exist, `findings` is empty and `briefing` indicates nothing new
- No findings are marked as processed by this function (user must explicitly review)

**Loop Invariants:** N/A

## Algorithmic Pseudocode

### Algorithm 1: Conversational Onboarding Pipeline (Screen 1)

```typescript
// ALGORITHM: processOnboardingMessage
// INPUT: userId, user input (text/URL/file), session state
// OUTPUT: Agent reply + updated business context + completeness

async function processOnboardingMessage(
  userId: string,
  input: string | File,
  session: OnboardingSession
): Promise<OnboardingResponse> {
  // ASSERT: userId is authenticated

  // Step 1: Detect and process input type via Context Capture Engine
  const capturedInputs: CapturedInput[] = [];
  let processedContent: string;

  if (input instanceof File) {
    const captured = await contextCapture.processFile(input, session.businessId);
    capturedInputs.push(captured);
    processedContent = `[User shared a file: ${input.name}]\nExtracted: ${JSON.stringify(captured.extracted)}`;
  } else if (isUrl(input)) {
    const captured = await contextCapture.processUrl(input);
    capturedInputs.push(captured);
    processedContent = `[User shared a URL: ${input}]\nPage analysis: ${JSON.stringify(captured.extracted)}`;
  } else if (looksLikeMeetingNotes(input)) {
    const captured = await contextCapture.processMeetingNotes(input);
    capturedInputs.push(captured);
    processedContent = `[User shared meeting notes]\nExtracted: ${JSON.stringify(captured.extracted)}`;
  } else {
    processedContent = input;
  }

  // Step 2: Create business record if first meaningful interaction
  if (!session.businessId) {
    const { data: business } = await insforge.from('businesses').insert([{
      user_id: userId,
      segment_type: 'A', // MVP default
    }]).select().single();
    session.businessId = business.id;
  }

  // Step 3: Load current memory context
  const { data: memories } = await insforge.from('business_memory')
    .select('*').eq('business_id', session.businessId);

  const contextSummary = memories.reduce((acc, m) => {
    acc[m.key] = m.value;
    return acc;
  }, {} as Record<string, string>);

  const REQUIRED_CONTEXT_KEYS = [
    'product_name', 'product_description', 'current_goal',
    'preferred_channel', 'preferred_tone', 'budget_mode',
    'target_audience', 'competitor_inspiration',
  ];

  const missingKeys = REQUIRED_CONTEXT_KEYS.filter(k => !contextSummary[k]);

  // Step 4: Send to Strategy Agent with conversational context
  const response = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [
      ...session.conversationHistory,
      {
        role: 'system',
        content: `You are greeting and getting to know a new business owner. No forms — this is a natural conversation.\n` +
          `Current known context: ${JSON.stringify(contextSummary)}\n` +
          `Missing context to naturally collect: ${missingKeys.join(', ')}\n` +
          `Guide the conversation to fill gaps without feeling like an interrogation.`,
      },
      { role: 'user', content: processedContent },
    ],
    context: { businessId: session.businessId },
  });

  // Step 5: Parse structured extractions and persist
  const parsed = JSON.parse(response.structured as string);

  // Persist inferred business fields
  if (parsed.inferredFields && Object.keys(parsed.inferredFields).length > 0) {
    await insforge.from('businesses')
      .update(parsed.inferredFields)
      .eq('id', session.businessId);
  }

  // Persist memory updates
  for (const update of parsed.memoryUpdates ?? []) {
    await insforge.from('business_memory').upsert([{
      business_id: session.businessId,
      key: update.key,
      value: update.value,
      source: 'agent',
    }], { onConflict: 'business_id,key' });
  }

  // Step 6: Calculate context completeness
  const updatedMemories = [...memories, ...(parsed.memoryUpdates ?? [])];
  const filledKeys = new Set(updatedMemories.map(m => m.key));
  const completenessScore = Math.round(
    (REQUIRED_CONTEXT_KEYS.filter(k => filledKeys.has(k)).length / REQUIRED_CONTEXT_KEYS.length) * 100
  );

  const knownFields: Record<string, string> = {};
  for (const m of updatedMemories) {
    knownFields[m.key] = m.value;
  }

  return {
    agentReply: parsed.reply,
    inferredFields: parsed.inferredFields ?? {},
    memoryUpdates: parsed.memoryUpdates ?? [],
    contextCompleteness: {
      score: completenessScore,
      missing: REQUIRED_CONTEXT_KEYS.filter(k => !filledKeys.has(k)),
      sufficient: completenessScore >= 70,
      knownFields,
    },
    capturedInputs,
  };
}
```

**Preconditions:**
- User is authenticated with valid InsForge session
- Strategy Agent prompt includes conversational intake instructions
- Context Capture Engine is initialized

**Postconditions:**
- Business record exists (created on first message if needed)
- Business memory updated with extracted key-value pairs
- Context completeness accurately reflects filled vs required keys
- Agent reply naturally guides user toward providing missing context
- All captured inputs (URLs, files, notes) are processed and stored

---

### Algorithm 2: War Room Multi-Agent Debate (Screen 3 — Full Screen)

```typescript
// ALGORITHM: runWarRoomDebate
// INPUT: topic, business context
// OUTPUT: Sequential agent turns yielded as async generator + final summary
// NOTE: War Room is a separate full-screen view (Screen 3), NOT a chat mode.
//       Three-column layout — one area per agent (Strategy, Creative, Growth).
//       User interjects via bottom input area. "End Debate" produces summary.
//       Summary gets pushed back to Screen 2's output panel when user returns.

async function* runWarRoomDebate(
  topic: string,
  context: BusinessContext
): AsyncGenerator<WarRoomTurn> {
  // ASSERT: topic is non-empty
  // ASSERT: context has sufficient business data (completeness >= 70%)

  const transcript: WarRoomTurn[] = [];
  const userInterjections: ChatMessage[] = [];

  // Step 1: Strategy Agent opens the debate (renders in Strategy column)
  const strategyResponse = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [{
      role: 'system',
      content: `You are in a War Room debate about: "${topic}"\n` +
        `Business context: ${JSON.stringify(context)}\n` +
        `Present your strategic position. Be opinionated and specific.`,
    }],
    context,
  });

  const strategyTurn: WarRoomTurn = {
    agent: 'strategy',
    content: strategyResponse.content,
    timestamp: new Date().toISOString(),
  };
  transcript.push(strategyTurn);
  yield strategyTurn;

  // Step 2: Creative Agent responds (renders in Creative column)
  const creativeResponse = await agentController.chat({
    role: CREATIVE_AGENT,
    messages: [{
      role: 'system',
      content: `You are in a War Room debate about: "${topic}"\n` +
        `Business context: ${JSON.stringify(context)}\n` +
        `Strategy Agent said: "${strategyResponse.content}"\n` +
        `Respond from a creative perspective. Challenge or build on Strategy's position.`,
    }],
    context,
  });

  const creativeTurn: WarRoomTurn = {
    agent: 'creative',
    content: creativeResponse.content,
    timestamp: new Date().toISOString(),
  };
  transcript.push(creativeTurn);
  yield creativeTurn;

  // Step 3: Growth Agent responds (renders in Growth column)
  const growthResponse = await agentController.chat({
    role: GROWTH_AGENT,
    messages: [{
      role: 'system',
      content: `You are in a War Room debate about: "${topic}"\n` +
        `Business context: ${JSON.stringify(context)}\n` +
        `Strategy Agent said: "${strategyResponse.content}"\n` +
        `Creative Agent said: "${creativeResponse.content}"\n` +
        `Respond from a growth/performance perspective. Weigh in on both positions.`,
    }],
    context,
  });

  const growthTurn: WarRoomTurn = {
    agent: 'growth',
    content: growthResponse.content,
    timestamp: new Date().toISOString(),
  };
  transcript.push(growthTurn);
  yield growthTurn;

  // POSTCONDITION: transcript contains exactly 3 turns (one per agent)
  // Additional rounds happen via injectUserInterjection()
}

async function injectUserInterjection(
  debate: WarRoomDebate,
  userMessage: string,
  context: BusinessContext
): Promise<WarRoomTurn> {
  // ASSERT: debate.turns.length >= 3 (initial round complete)
  // ASSERT: userMessage is non-empty

  debate.userInterjections.push({ role: 'user', content: userMessage });

  // Build full transcript for next agent
  const fullTranscript = debate.turns.map(t =>
    `${t.agent.toUpperCase()} Agent: ${t.content}`
  ).join('\n\n');

  // Determine which agent responds next (round-robin from last agent)
  const lastAgent = debate.turns[debate.turns.length - 1].agent;
  const agentOrder: AgentRole['name'][] = ['strategy', 'creative', 'growth'];
  const nextIndex = (agentOrder.indexOf(lastAgent) + 1) % 3;
  const nextAgent = agentOrder[nextIndex];

  const agentRoles = { strategy: STRATEGY_AGENT, creative: CREATIVE_AGENT, growth: GROWTH_AGENT };

  const response = await agentController.chat({
    role: agentRoles[nextAgent],
    messages: [{
      role: 'system',
      content: `War Room debate on: "${debate.topic}"\n` +
        `Full transcript:\n${fullTranscript}\n\n` +
        `The user just interjected: "${userMessage}"\n` +
        `Respond incorporating the user's input. Adjust your position if warranted.`,
    }],
    context,
  });

  const turn: WarRoomTurn = {
    agent: nextAgent,
    content: response.content,
    timestamp: new Date().toISOString(),
  };
  debate.turns.push(turn);

  return turn;
}

async function endWarRoomDebate(
  debate: WarRoomDebate,
  context: BusinessContext
): Promise<WarRoomSummary> {
  // Generate summary via Strategy Agent (as moderator)
  const fullTranscript = debate.turns.map(t =>
    `${t.agent.toUpperCase()} Agent: ${t.content}`
  ).join('\n\n');

  const summaryResponse = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [{
      role: 'system',
      content: `Summarize this War Room debate.\nTopic: "${debate.topic}"\n` +
        `Transcript:\n${fullTranscript}\n\n` +
        `Produce: key arguments per agent, consensus (if any), actionable outputs, recommendations.`,
    }],
    context,
  });

  const summary = JSON.parse(summaryResponse.structured as string);

  const warRoomSummary: WarRoomSummary = {
    topic: debate.topic,
    keyArguments: summary.keyArguments,
    consensus: summary.consensus ?? null,
    actionableOutputs: summary.actionableOutputs,
    recommendations: summary.recommendations,
  };

  // Push summary to Screen 2's output panel when user returns
  // This is handled by the navigation layer — summary is stored in shared state
  return warRoomSummary;
}
```

**Preconditions:**
- All three agent system prompts are configured for debate mode
- Business context is sufficient for informed debate
- Sequential execution (not parallel) — each agent sees previous responses
- User has navigated to Screen 3 (War Room is a separate full-screen view)

**Postconditions:**
- Initial round produces exactly 3 turns (Strategy → Creative → Growth), each in their column
- User interjections trigger the next agent in round-robin order
- Each agent's prompt includes the full debate transcript + user interjections
- Summary captures key arguments, consensus, and actionable outputs
- Summary is pushed back to Screen 2's output panel when user returns to Workspace

**Loop Invariants:**
- Transcript grows monotonically — no turns are removed or modified
- Agent order follows strict round-robin: strategy → creative → growth → strategy → ...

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

---

### Algorithm 5: Live Agent Research Pipeline

```typescript
// ALGORITHM: liveAgentResearchPipeline
// INPUT: businessId (called by scheduled InsForge Function)
// OUTPUT: Research findings stored in research_feed table

// --- Serverless Function (InsForge Functions) ---
async function liveAgentResearch(businessId: string): Promise<void> {
  // Step 1: Load business context + competitor/keyword list
  const { data: business } = await insforge.from('businesses')
    .select('*').eq('id', businessId).single();

  const { data: memories } = await insforge.from('business_memory')
    .select('*').eq('business_id', businessId);

  const competitorList = memories.find(m => m.key === 'competitor_list')?.value ?? '';
  const keywords = memories.find(m => m.key === 'research_keywords')?.value ?? '';

  // Step 2: Search web for relevant findings (simulated for MVP)
  // For hackathon: this step is pre-populated. In production:
  // const webResults = await searchWeb(competitorList, keywords, business.business_category);

  // Step 3: Pass findings through Strategy Agent to summarize
  const summaryResponse = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [{
      role: 'system',
      content: `You are a research analyst for ${business.product_name}.
        Business category: ${business.business_category}
        Target audience: ${business.target_audience}
        Competitors: ${competitorList}
        Keywords: ${keywords}
        
        Analyze these findings and produce structured research items.
        For each item: title, summary, type (competitor/market/trend/news), 
        relevance_score (0-100), is_urgent (boolean).`,
    }],
    context: { businessId },
  });

  const findings = JSON.parse(summaryResponse.structured as string);

  // Step 4: Store results in research_feed table
  for (const finding of findings) {
    await insforge.from('research_feed').insert([{
      business_id: businessId,
      type: finding.type,
      title: finding.title,
      summary: finding.summary,
      source_url: finding.source_url ?? null,
      relevance_score: finding.relevance_score,
      is_urgent: finding.is_urgent ?? false,
      processed: false,
    }]);
  }

  // POSTCONDITION: New research findings stored with processed = false
}

// --- Client-Side: Fetch and Display ---
async function fetchLiveAgentBriefing(businessId: string): Promise<{
  findings: ResearchFeed[];
  briefing: string;
  urgentCount: number;
}> {
  // Step 1: Fetch unprocessed findings sorted by relevance
  const { data: findings } = await insforge.from('research_feed')
    .select('*')
    .eq('business_id', businessId)
    .eq('processed', false)
    .order('relevance_score', { ascending: false });

  if (!findings || findings.length === 0) {
    return { findings: [], briefing: 'Nothing new since your last visit.', urgentCount: 0 };
  }

  const urgentCount = findings.filter(f => f.is_urgent).length;

  // Step 2: Generate conversational briefing via Strategy Agent
  const briefingResponse = await agentController.chat({
    role: STRATEGY_AGENT,
    messages: [{
      role: 'user',
      content: `Summarize these research findings as a brief "while you were away" update.
        Be conversational and highlight urgent items first.
        Findings: ${JSON.stringify(findings.slice(0, 10))}`, // cap at 10 for prompt size
    }],
    context: { businessId },
  });

  return {
    findings,
    briefing: briefingResponse.content,
    urgentCount,
  };
}
```

**Preconditions:**
- Business record exists with business_category populated
- research_feed table exists and is accessible
- For MVP: research_feed is pre-populated with simulated data

**Postconditions:**
- Research findings stored with type, relevance_score, and urgency flag
- Client-side briefing summarizes unprocessed findings conversationally
- Urgent items are highlighted in the briefing
- Findings remain unprocessed until user explicitly reviews them

## Example Usage

### Example 1: Conversational Onboarding (Screen 1)

```typescript
// User starts a conversation — no forms
const session = await onboardingChat.startConversation(currentUser.id);
// Agent greets: "Hey! I'm your marketing co-pilot. Tell me about your business —
//   what do you sell, and who do you sell it to?"

// User types naturally
const r1 = await onboardingChat.sendMessage(session,
  "I make hand-poured soy candles with essential oils. Eco-friendly packaging. $29 each."
);
// r1.agentReply → "Love that — eco-friendly candles are having a moment. Who's your
//   ideal customer? And do you have a website I can check out?"
// r1.contextCompleteness → { score: 25, missing: ['current_goal', ...], sufficient: false }
// r1.inferredFields → { product_name: 'Soy Candles', price: 29, business_category: 'Home & Lifestyle' }

// User pastes a URL
const r2 = await onboardingChat.sendMessage(session, "https://example-candles.com");
// Context Capture Engine analyzes the page
// r2.agentReply → "Nice site! I can see you're targeting eco-conscious women. Your brand
//   tone feels warm and natural. What's your main goal right now — first sales, awareness, or growth?"
// r2.contextCompleteness → { score: 50, missing: ['current_goal', 'budget_mode'], sufficient: false }

// User drops a file (meeting notes from a brainstorm)
const r3 = await onboardingChat.sendMessage(session, meetingNotesFile);
// r3.agentReply → "Great notes! I see you're planning an Instagram-first launch with a
//   $500/month budget. I think I have enough to get started — ready to move to the workspace?"
// r3.contextCompleteness → { score: 87, sufficient: true }
// → "What I Know" indicator shows: product, price, audience, channel, budget, goal ✓
```

### Example 2: Workspace Chat + Interactive Output (Screen 2)

```typescript
// Conversation carries over from Screen 1
const chatResponse = await workspaceChat.sendMessage(
  "Let's create a campaign for my candle launch"
);
// chatResponse.agentReply → "On it! I'm generating a few campaign directions for you..."
// chatResponse.outputPanelUpdate → { type: 'direction-cards', data: { directions: [...] } }

// Right panel shows 3 direction cards (each CLICKABLE):
// [1] "Eco-Warrior Launch" (Recommended) — conversion-first, est. 12K reach, 3.2% CTR
// [2] "Cozy Vibes Brand Play" — brand-first, est. 25K reach, 1.8% CTR
// [3] "A/B Test Sprint" — test-first, est. 8K reach, variable CTR

// User clicks CTR metric on card 1, highlights "3.2%", adds comment "this seems low"
const ref = outputPanel.onAddComment('direction-1-ctr', 'this seems low');
// ref.formattedRef → "[Re: CTR 3.2%] this seems low"
// → Chat receives structured reference
const refResponse = await workspaceChat.discussOutputReference(ref);
// refResponse.agentReply → "3.2% is actually solid for a launch campaign in the
//   eco-lifestyle space. Industry average is 2.1%. But if you want higher, we could..."

// User selects direction via chat
const selectResponse = await workspaceChat.sendMessage("Go with the eco-warrior one");
// Right panel updates to show full campaign package:
// hook, caption, CTA, script, AI-generated image, channel, audience, test plan
// Each element is clickable and annotatable
```

### Example 3: War Room Debate (Screen 3 — Full Screen)

```typescript
// User triggers War Room from Screen 2 chat
const chatResponse = await workspaceChat.sendMessage("I'm ready to finalize my campaign strategy");
// chatResponse.agentReply → "Great — let's bring in the full team. Opening the War Room..."
workspaceChat.triggerWarRoom("Should we go Instagram-only or split budget across Instagram + TikTok?");
// → Navigates to Screen 3 (full-screen War Room)

// Three-column layout — each agent's response appears in their dedicated area
// Strategy Column: "Instagram-only gives us focused spend and better attribution..."
// Creative Column: "TikTok's organic reach is unmatched right now. Split 60/40..."
// Growth Column: "The data says Instagram converts better for eco products, but TikTok
//   drives discovery. I'd test TikTok with 20% budget first..."

// User interjects via bottom input area
await warRoom.interject("What if my audience is mostly 30+? Does TikTok still make sense?");
// Next agent in rotation responds in their column, incorporating the constraint...

// End debate
const summary = await warRoom.endDebate();
// Full-screen summary view with key arguments, consensus, recommendations

// User returns to Screen 2 — summary is pushed to the output panel
warRoom.pushSummaryToWorkspace(summary);
// → Screen 2 right panel now shows: War Room Summary with deliverables
```

### Example 4: Live Agent Badge (Screen 2 — Corner Indicator)

```typescript
// User is on Screen 2 — Live Agent badge in upper-right shows "3 new"
// Badge pulses to indicate unprocessed findings

// User clicks the badge
const findings = await liveAgentBadge.expandFindings(businessId);
// Right panel shows research feed cards sorted by relevance + urgency:
//   🔴 URGENT: Your competitor 'GlowCo' just launched a 30% off sale
//   📊 The eco-candle market grew 15% this quarter
//   📰 Instagram just updated their Reels algorithm — longer videos get more reach

// User clicks a specific finding to discuss it in chat
const ref = liveAgentBadge.onFindingClick(urgentFinding);
// ref.formattedRef → "[Re: GlowCo 30% off sale] How should I respond to this?"
// → Chat receives the structured reference, Strategy Agent responds:
// "Don't match the discount — it'll hurt your premium positioning. Instead,
//   emphasize your eco-friendly angle. Consider a 'value bundle' with free shipping..."

// User can also trigger refresh via chat (without clicking badge)
const chatResponse = await workspaceChat.sendMessage("check what's new with competitors");
// → Fetches latest research_feed, renders in output panel
// chatResponse.agentReply → "I found 2 new things since you last checked..."
```

### Example 5: Performance Diagnosis (Screen 2)

```typescript
// User asks about performance in the chat
const perfResponse = await workspaceChat.sendMessage("How's my campaign doing?");
// Chat: Plain-English diagnosis
// Right panel: Performance dashboard with metrics + AI diagnosis + NBA cards

// perfResponse.outputPanelUpdate → {
//   type: 'performance-dashboard',
//   data: {
//     metrics: { impressions: 12400, clicks: 396, ctr: 0.032, ... },
//     diagnosis: {
//       whatsWorking: ["Strong CTR on Instagram Stories", "CTA resonates with eco audience"],
//       funnelWeakness: "Drop-off between click and conversion",
//       explanation: "Your ads grab attention but the landing page isn't converting..."
//     },
//     recommendations: [
//       { priority: 1, action: "A/B test landing page headline", type: "optimize" },
//       { priority: 2, action: "Add social proof to product page", type: "optimize" },
//       { priority: 3, action: "Partner with eco-lifestyle micro-creator", type: "collaborate",
//         partnerSuggestion: { type: "creator", reason: "..." } }
//     ]
//   }
// }
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Auth Isolation

*For any* user U and any database record R (business, campaign, business_memory, performance, or research_feed) where R belongs to a different user, querying as U shall return no data and mutations shall be denied.

**Validates: Requirements 2.1, 2.2, 2.3, 18.5**

### Property 2: File Upload Validation

*For any* file provided for upload (via chat drop or Context Capture), the validator shall accept the file if and only if its type is one of image/jpeg, image/png, or image/webp AND its size is at most 5MB; all other files shall be rejected.

**Validates: Requirement 2.4**

### Property 3: Default Segment Assignment

*For any* newly created business record (created on first meaningful extraction from conversation), the segment_type field shall be 'A'.

**Validates: Requirement 3.2**

### Property 4: Business Memory Uniqueness

*For any* business and any sequence of Business_Memory upserts (from conversation or context capture), there shall be at most one record per (business_id, key) pair after all upserts complete.

**Validates: Requirements 3.3, 3.4**

### Property 5: Context Completeness Monotonicity

*For any* onboarding session and any sequence of Business_Memory additions, the Context_Completeness score after each addition shall be greater than or equal to the score before that addition.

**Validates: Requirement 3.5**

### Property 6: Context Completeness Calculation

*For any* set of filled context keys, the Context_Completeness score shall equal (number of filled required keys / total required keys) × 100, and the sufficient flag shall be true if and only if the score is at least 70.

**Validates: Requirement 3.6**

### Property 7: Screen Transition Guard

*For any* user on Screen 1 (Onboarding Chat), transition to Screen 2 (Workspace) shall be enabled if and only if Context_Completeness score >= 70. *For any* user on Screen 2, transition to Screen 3 (War Room) shall be available at any time via the chat or a UI trigger. Transition from Screen 3 back to Screen 2 shall always be available.

**Validates: Requirements 12.1, 12.2**

### Property 8: Input Type Detection

*For any* input provided to the Context_Capture_Engine, the detected type shall be exactly one of 'text', 'url', 'file', or 'meeting_notes'. For any valid URL string, the engine shall detect it as type 'url'.

**Validates: Requirements 4.1, 4.4**

### Property 9: AI-Inferred Field Enum Validation

*For any* AI-inferred business fields, price_positioning shall be one of 'budget', 'mid-range', or 'premium'; marketing_maturity shall be one of 'beginner', 'intermediate', or 'advanced'; and growth_mode shall be one of 'launch', 'grow', or 'scale'.

**Validates: Requirements 5.2, 5.3, 5.4**

### Property 10: Campaign Directions Structure

*For any* set of generated campaign directions, the array shall contain exactly 2 or 3 items, exactly one item shall have recommended set to true with a non-empty recommendationReason, and each item shall include a complete What_If_Simulation with non-empty estimatedReach, estimatedCTR, estimatedCPA, confidence, and assumptions.

**Validates: Requirements 6.1, 6.2, 6.3**

### Property 11: Context Sufficiency Guard

*For any* business with Context_Completeness score below 70, requesting campaign direction generation shall be rejected.

**Validates: Requirement 6.5**

### Property 12: Campaign Status Transition Ordering

*For any* campaign, status transitions shall follow the order draft → packaged → launched with no backward transitions permitted, and a campaign in 'packaged' status shall have all asset fields (caption, cta, hook, script, visual_direction, recommended_channel, suggested_audience) non-null.

**Validates: Requirements 7.3, 7.4**

### Property 13: Performance Metrics Bounds

*For any* performance record, impressions, clicks, conversions, CPC, and CPA shall be non-negative, and CTR shall be between 0 and 1 inclusive.

**Validates: Requirement 13.2**

### Property 14: Diagnosis Completeness

*For any* AI diagnosis generated by the Growth Agent, the whatsWorking list shall be non-empty, funnelWeakness shall be a non-empty string, and explanation shall be a non-empty string.

**Validates: Requirement 14.1**

### Property 15: Recommendation Structure and Ordering

*For any* set of recommendations generated by the Growth Agent, there shall be 2 to 3 items, each with a priority in {1, 2, 3}, a non-empty action, a non-empty rationale, and a type in {optimize, expand, test, collaborate}; the list shall be sorted by priority in ascending order; and any recommendation with type 'collaborate' shall include a Partner_Suggestion with a type in {creator, KOL, agency} and a non-empty reason.

**Validates: Requirements 15.1, 15.2, 15.3**

### Property 16: Agent Role Routing and Context Injection

*For any* AI request specifying an agent role, the Agent_Controller shall select the system prompt corresponding to that role ('strategy' → Strategy Agent, 'creative' → Creative Agent, 'growth' → Growth Agent) and shall inject the current business context and Business_Memory into the request.

**Validates: Requirements 16.1, 16.2**

### Property 17: War Room Debate Ordering

*For any* War Room debate on Screen 3, the initial round shall produce exactly 3 turns in the order Strategy → Creative → Growth, each rendered in their dedicated column. Each agent's prompt shall include the complete transcript of all prior turns. User interjections (via the bottom input area) shall trigger the next agent in round-robin order.

**Validates: Requirements 11.2, 11.3, 11.4**

### Property 18: War Room Transcript Immutability

*For any* War Room debate, once a turn is added to the transcript, it shall not be removed or modified. The transcript shall grow monotonically.

**Validates: Requirement 11.7**

### Property 19: Research Feed Validation

*For any* research_feed entry, type shall be one of 'competitor', 'market', 'trend', or 'news'; relevance_score shall be between 0 and 100 inclusive; title and summary shall be non-empty strings; and the processed flag shall be false when created.

**Validates: Requirements 18.1, 18.2**

### Property 20: Research Feed Processing State Monotonicity

*For any* research_feed entry, the processed flag shall only transition from false to true (after user review), and shall never transition from true back to false.

**Validates: Requirement 18.3**

### Property 21: Interactive Output Panel — User-Driven Updates

*For any* output panel content update on Screen 2, the content shall change only when the user explicitly requests it via a chat message or by clicking an interactive element (including the Live Agent badge). The output panel shall NOT auto-update from background processes.

**Validates: Requirement 9.5**

### Property 22: Interactive Output Panel — Annotation Flow

*For any* user interaction with an output element (click, highlight, comment), the system shall produce a valid OutputReference containing the element type, element ID, optional selected text, user comment, and a formatted reference string. This reference shall be injectable into the chat as a structured message that the Strategy Agent can respond to.

**Validates: Requirement 9.3**

### Property 23: Live Agent Badge — Non-Interruption

*For any* state of the Live Agent badge (showing notification count, expanded, or collapsed), the main chat conversation on Screen 2 shall not be interrupted, paused, or mode-switched. The badge operates independently of the chat flow.

**Validates: Requirement 10.5**

### Property 24: Research Feed Sorting

*For any* set of research findings displayed when the Live Agent badge is expanded, the findings shall be sorted by relevance_score in descending order with urgent items highlighted.

**Validates: Requirement 10.3**

### Property 25: Conversation Continuity

*For any* transition from Screen 1 to Screen 2, the conversation history from the onboarding chat shall be carried forward and available in Screen 2's chat. *For any* transition from Screen 2 to Screen 3 (War Room) and back, the Screen 2 chat history and output panel state shall be preserved. The War Room summary shall be available in Screen 2's output panel upon return.

**Validates: Requirements 12.1, 12.3, 12.4**

### Property 26: State Preservation on Error

*For any* error occurring during the onboarding, workspace, or war room workflow, the system shall preserve all user input, conversation state, and output panel state so the user can retry without data loss.

**Validates: Requirement 17.4**

## Error Handling

### Error Scenario 1: AI Agent Timeout / Failure

**Condition**: InsForge AI endpoint returns an error or times out during any agent call (Strategy, Creative, Growth, or War Room debate).
**Response**: Display a user-friendly message: "Our AI is taking a moment — please try again." Preserve all conversation history and form state so the user can retry without data loss.
**Recovery**: Retry the AI call up to 2 times with exponential backoff (1s, 3s). If all retries fail, log the error and surface a "Try again" button. No database state is corrupted because AI calls are read-only until their results are explicitly persisted. In the War Room (Screen 3), the debate pauses and can resume from the last completed turn.

### Error Scenario 2: File Upload Failure (Context Capture)

**Condition**: InsForge Storage returns an error during file upload from chat (dropped file, pasted image).
**Response**: Show inline error in the chat: "Couldn't process that file — try again or describe it in text instead." The conversation continues without the file context.
**Recovery**: The agent can still work with text-based context. File upload can be retried. No conversation state is lost.

### Error Scenario 3: URL Analysis Failure

**Condition**: Context Capture Engine fails to fetch or analyze a pasted URL (404, timeout, blocked).
**Response**: Show inline note in chat: "I couldn't access that URL. Can you tell me what's on the page?" The agent continues the conversation and asks the user to describe the content.
**Recovery**: The URL is logged for potential retry. The agent adapts by asking clarifying questions instead.

### Error Scenario 4: Structured JSON Parse Failure

**Condition**: AI agent returns a response that cannot be parsed as valid JSON when structured output is expected (e.g., campaign directions, memory updates, War Room summary).
**Response**: Fall back to displaying the raw text response to the user. Log the parse error for debugging.
**Recovery**: Re-prompt the agent with an explicit instruction to return valid JSON. If the second attempt also fails, surface the raw response and allow the user to manually proceed.

### Error Scenario 5: Image Generation Failure

**Condition**: Gemini 3 Pro image generation fails or returns an unusable result.
**Response**: Display a placeholder visual in the output panel with the campaign's text assets (hook, caption) styled as a text-based ad preview card.
**Recovery**: Offer a "Regenerate Visual" button. The campaign can still be packaged and launched without a generated image — the visual_direction text serves as a brief for manual creation.

### Error Scenario 6: Database Write Failure

**Condition**: InsForge PostgREST returns an error on INSERT or UPDATE (constraint violation, network error, auth token expired).
**Response**: Display a toast notification with the error. For auth token expiry, redirect to login. For constraint violations, show specific field-level errors in the chat.
**Recovery**: For network errors, retry once. For auth errors, refresh the session token and retry. For constraint violations, surface the issue to the user for correction. All writes use the `{data, error}` pattern — check `error` before proceeding.

### Error Scenario 7: War Room Debate Interruption

**Condition**: An agent call fails mid-debate (after 1 or 2 agents have responded but before all 3 complete) on the full-screen War Room (Screen 3).
**Response**: Show the completed turns in their respective columns and indicate which agent failed. Display "Resume Debate" button in the War Room.
**Recovery**: Resume from the last completed turn. The failed agent's prompt includes all prior turns, so no context is lost. The debate transcript is preserved in React state. Since War Room is a full-screen view, the user remains on Screen 3 and can retry without navigating away.

### Error Scenario 8: Research Feed Empty / Stale (Live Agent Badge)

**Condition**: User clicks the Live Agent badge but research_feed has no unprocessed entries (or no entries at all).
**Response**: Badge shows "0 new". If clicked, the output panel shows a message: "Nothing new since your last visit. You can ask me to check on competitors in the chat." The chat is not interrupted.
**Recovery**: User can type "check what's new with competitors" in the chat to trigger a manual refresh. For MVP, admin can re-populate research_feed data.

## Testing Strategy

### Unit Testing Approach

- Test context completeness calculation with various memory states
- Test input type detection (URL, file, meeting notes, plain text) in Context Capture Engine
- Test campaign direction parsing and recommendation uniqueness assertion
- Test status transition guards (draft → packaged → launched, no backward)
- Test War Room agent ordering (strategy → creative → growth round-robin) and column assignment
- Test research_feed relevance sorting and urgency filtering
- Test Live Agent badge notification count calculation
- Test interactive output panel annotation flow (click → highlight → comment → OutputReference)
- Test OutputReference formatting (e.g., "[Re: CTR 3.2%] this seems low")
- Test War Room summary push-back to Screen 2 output panel state
- Mock InsForge SDK responses for isolated component testing
- Target: 80%+ coverage on business logic functions

### Property-Based Testing Approach

**Property Test Library**: fast-check

- **Context Completeness Monotonicity**: Generate random sequences of memory updates and verify score never decreases
- **Direction Recommendation Uniqueness**: Generate random arrays of 2-3 directions and verify exactly one is recommended after processing
- **Campaign Status Ordering**: Generate random sequences of status transitions and verify no backward transitions are accepted
- **Memory Key Uniqueness**: Generate random sequences of upserts and verify no duplicate keys per business
- **Metric Bounds**: Generate random performance metrics and verify all constraints (non-negative, CTR ∈ [0,1]) hold after normalization
- **War Room Transcript Monotonicity**: Generate random debate sequences with interjections and verify transcript only grows
- **Research Feed Score Bounds**: Generate random relevance_scores and verify all are within [0, 100]
- **Interactive Output — User-Driven Updates**: Generate random sequences of output panel interactions and verify content only changes on explicit user actions (chat message or click), never from background processes
- **Annotation Roundtrip**: Generate random element selections + comments and verify the produced OutputReference can be parsed back to its constituent parts

### Integration Testing Approach

- Test full onboarding conversation → context extraction → business record creation flow
- Test URL paste → Context Capture → agent analysis pipeline
- Test campaign generation → direction selection → asset packaging → image generation pipeline
- Test War Room: navigate to Screen 3 → 3 agent turns in columns → user interjection → additional round → end debate → summary pushed to Screen 2
- Test Live Agent badge: badge count update → click to expand → findings in output panel → click finding → structured reference in chat → agent response
- Test interactive output panel: click metric → highlight text → add comment → verify OutputReference injected into chat → verify agent responds to reference
- Test performance data loading → AI diagnosis → recommendation persistence
- Test auth flow: register → login → create business → verify ownership isolation
- Test screen transitions: Screen 1 → Screen 2 (conversation continuity), Screen 2 → Screen 3 (War Room), Screen 3 → Screen 2 (summary push-back)
- Use InsForge test environment to avoid polluting production data

## Performance Considerations

- **AI Call Latency**: Agent calls may take 2-5 seconds. Use streaming responses where supported to show progressive output. Display skeleton loaders during AI processing. War Room debates show each agent's response as it arrives (sequential, not blocking).
- **War Room Sequential Calls**: Each War Room round requires 3 sequential AI calls (Strategy → Creative → Growth). Total latency ~6-15 seconds per round. Show each agent's response progressively as it completes rather than waiting for all three.
- **Image Generation**: Gemini 3 Pro image generation may take 5-15 seconds. Show a progress indicator and generate the image asynchronously after the text assets are displayed in the output panel.
- **Database Queries**: All queries filter by `user_id` or `business_id` with indexed foreign keys. No full table scans expected at MVP scale. research_feed queries additionally filter on `processed` flag.
- **Bundle Size**: Use React lazy loading for Screen 2 and Screen 3 components since users start on Screen 1. Tailwind CSS 3.4 purging keeps CSS minimal. Output panel components are loaded on demand based on content type. War Room (Screen 3) is a separate route loaded only when triggered.
- **Memory Management**: Conversation history is kept in React state (not persisted to DB for MVP). Cap at 50 messages per session to prevent unbounded growth. War Room transcripts are capped at 20 turns. War Room summary is stored in shared state for push-back to Screen 2.
- **Research Feed**: For MVP, research_feed is pre-populated. In production, the scheduled InsForge Function runs on a configurable interval (every 6-12 hours). Findings are paginated (10 per page) in the output panel. Badge count is fetched periodically (every 60 seconds) with a lightweight COUNT query.

## Security Considerations

- **Row-Level Security**: All database tables (businesses, business_memory, campaigns, performance, research_feed) must have RLS policies ensuring users can only access their own data (`user_id = auth.uid()` or via business ownership chain).
- **API Key Protection**: InsForge anon key is exposed in the client (by design for BaaS), but RLS policies prevent unauthorized data access. No secret keys in frontend code.
- **File Upload Validation**: Validate file type (image/*) and size (≤ 5MB) on both client and storage bucket policy. Sanitize filenames to prevent path traversal. Context Capture Engine validates file types before upload.
- **URL Analysis Safety**: Context Capture Engine only fetches URLs for content extraction — no execution of scripts or following of redirects beyond standard HTTP. URLs are sanitized before display.
- **AI Prompt Injection**: Agent system prompts are server-defined constants. User input is passed as user messages, never interpolated into system prompts. War Room debate transcripts are passed as structured context, not raw string interpolation. Structured output parsing uses try/catch to handle malformed responses.
- **Auth Token Handling**: InsForge SDK manages JWT tokens automatically. Session refresh is handled by the SDK. No manual token storage in localStorage beyond what the SDK manages.
- **Input Sanitization**: All user-provided text (chat messages, pasted URLs, meeting notes) is sanitized before display to prevent XSS. React's default escaping handles most cases.
- **War Room Isolation**: War Room debates on Screen 3 are session-scoped and not persisted to the database (only the final summary is optionally saved and pushed to Screen 2). No cross-user debate data leakage.

## Dependencies

| Dependency | Version | Purpose |
|---|---|---|
| `react` | ^18.x | UI framework |
| `react-dom` | ^18.x | React DOM renderer |
| `vite` | ^5.x | Build tool and dev server |
| `tailwindcss` | 3.4.x | Utility-first CSS (NOT v4) |
| `@insforge/sdk` | latest | InsForge BaaS client (auth, DB, storage, AI, functions) |
| `react-router-dom` | ^6.x | Client-side routing between 3 screens |
| `fast-check` | ^3.x | Property-based testing library |
| `vitest` | ^1.x | Unit test runner |
| `@testing-library/react` | ^14.x | React component testing utilities |
