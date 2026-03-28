# Implementation Plan: AdPilot AI

## Overview

Build a desktop-first AI marketing workspace (React + Vite + Tailwind CSS 3.4) powered by InsForge BaaS with three screens: Onboarding Chat, Workspace (chat + interactive output), and War Room (multi-agent debate). Implementation uses TypeScript throughout, with InsForge SDK for all backend operations.

## Tasks

- [x] 1. Project scaffolding and InsForge SDK setup
  - [x] 1.1 Initialize project with Vite + React + TypeScript + Tailwind CSS 3.4
    - Use InsForge `download-template` MCP tool to scaffold the project
    - Install `@insforge/sdk@latest`
    - Lock Tailwind CSS to 3.4 in package.json (NOT v4)
    - Configure Vite environment variables for `VITE_INSFORGE_ANON_KEY`
    - _Requirements: N/A (infrastructure)_

  - [x] 1.2 Create InsForge SDK client singleton
    - Create `src/lib/insforge.ts` with `createClient({ baseUrl: 'https://7ejindf8.us-west.insforge.app', anonKey })` 
    - Export typed client instance for DB, Auth, Storage, AI, Functions
    - _Requirements: 16.1, 16.2_

  - [x] 1.3 Set up database schema via InsForge MCP tools
    - Create `businesses` table with all fields from the Business data model (id, user_id, product_name, product_image, logo, price, product_description, website_url, social_profile_url, business_category, target_audience, price_positioning, brand_tone, segment_type, data_maturity, marketing_maturity, growth_mode, created_at, updated_at)
    - Create `business_memory` table (id, business_id, key, value, source, created_at, updated_at) with unique constraint on (business_id, key)
    - Create `campaigns` table with all fields from the Campaign data model including JSON columns for campaign_directions and what_if_simulation
    - Create `performance` table with all fields including JSON columns for channel_performance, audience_performance, ai_diagnosis, recommended_actions
    - Create `research_feed` table (id, business_id, type, title, summary, source_url, relevance_score, is_urgent, processed, created_at)
    - Add foreign key constraints: business_memory → businesses, campaigns → businesses, performance → campaigns, research_feed → businesses
    - _Requirements: 3.2, 3.4, 6.4, 7.2, 18.1, 18.2_

  - [x] 1.4 Set up RLS policies for data isolation
    - Enable RLS on all five tables (businesses, business_memory, campaigns, performance, research_feed)
    - Create policies: users can only SELECT/INSERT/UPDATE/DELETE rows where `user_id = auth.uid()` (businesses) or where the parent business belongs to the user (business_memory, campaigns, performance, research_feed)
    - _Requirements: 2.1, 2.2, 2.3, 18.5_

  - [x] 1.5 Create storage buckets
    - Create `product-images` bucket via InsForge MCP tools
    - Create `logos` bucket via InsForge MCP tools
    - Create `campaign-visuals` bucket via InsForge MCP tools
    - _Requirements: 8.2_

  - [x] 1.6 Set up InsForge Auth with email + OAuth
    - Configure email/password authentication
    - Configure Google OAuth provider
    - Configure GitHub OAuth provider
    - _Requirements: 1.1, 1.2_

- [x] 2. Checkpoint — Verify infrastructure
  - Ensure database tables, RLS policies, storage buckets, and auth are configured correctly. Ask the user if questions arise.

- [x] 3. Core types, auth UI, and routing
  - [x] 3.1 Define shared TypeScript interfaces and types
    - Create `src/types/index.ts` with all interfaces: Business, BusinessMemory, Campaign, CampaignDirection, WhatIfEstimate, Performance, ChannelMetrics, AudienceMetrics, AIDiagnosis, Recommendation, PartnerSuggestion, ResearchFeed, ChatMessage, AgentRole, AgentRequest, AgentResponse, WarRoomTurn, WarRoomDebate, WarRoomSummary, OutputReference, OutputAnnotation, OutputPanelContent, OutputContentType, ContextCompleteness, OnboardingSession, OnboardingResponse, CapturedInput, InputType
    - _Requirements: 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 7.3, 13.2, 14.1, 15.1_

  - [ ]* 3.2 Write property tests for type validation helpers
    - **Property 9: AI-Inferred Field Enum Validation** — price_positioning in {budget, mid-range, premium}, marketing_maturity in {beginner, intermediate, advanced}, growth_mode in {launch, grow, scale}
    - **Validates: Requirements 5.2, 5.3, 5.4**
    - **Property 13: Performance Metrics Bounds** — impressions, clicks, conversions, CPC, CPA non-negative; CTR between 0 and 1
    - **Validates: Requirement 13.2**

  - [x] 3.3 Build auth pages (Login, Register) and auth context
    - Create `src/contexts/AuthContext.tsx` with session management, auto-refresh, login/register/logout methods
    - Create `src/pages/LoginPage.tsx` with email/password + OAuth buttons (Google, GitHub)
    - Create `src/pages/RegisterPage.tsx` with email/password + OAuth registration
    - Handle session token auto-refresh via InsForge SDK
    - Display descriptive error messages on invalid credentials
    - Redirect to login on logout
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

  - [x] 3.4 Set up React Router with protected routes and screen navigation
    - Create route structure: `/login`, `/register`, `/onboarding` (Screen 1), `/workspace` (Screen 2), `/warroom` (Screen 3)
    - Create `ProtectedRoute` component that redirects unauthenticated users to login
    - Implement screen transition guards: Screen 1 → Screen 2 only when context completeness >= 70; Screen 2 → Screen 3 always available; Screen 3 → Screen 2 always available
    - _Requirements: 12.1, 12.2_

  - [ ]* 3.5 Write property test for screen transition guard
    - **Property 7: Screen Transition Guard** — transition to Screen 2 enabled iff completeness >= 70; Screen 2 ↔ Screen 3 always available
    - **Validates: Requirements 12.1, 12.2**

- [x] 4. Agent Controller and Context Capture Engine
  - [x] 4.1 Implement Agent Controller
    - Create `src/services/agentController.ts`
    - Define three agent system prompts (Strategy, Creative, Growth) as constants
    - Implement `chat(request: AgentRequest): Promise<AgentResponse>` — selects system prompt by role, injects business context + memory, calls InsForge AI endpoint
    - Implement `generateImage(prompt: string, model?: string): Promise<string>` — calls InsForge AI image generation
    - Implement retry logic: up to 2 retries with exponential backoff (1s, 3s) on AI errors/timeouts
    - Implement JSON parse fallback: if structured response fails to parse, return raw text and log error
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5_

  - [ ]* 4.2 Write property test for agent role routing
    - **Property 16: Agent Role Routing and Context Injection** — each role maps to correct system prompt; business context and memory are always injected
    - **Validates: Requirements 16.1, 16.2**

  - [x] 4.3 Implement Context Capture Engine
    - Create `src/services/contextCapture.ts`
    - Implement `detectInputType(input: string | File): InputType` — detect URL, file, meeting notes, or plain text
    - Implement `processUrl(url: string): Promise<CapturedInput>` — extract URL content summary for agent
    - Implement `processFile(file: File, businessId: string): Promise<CapturedInput>` — validate file type (image/jpeg, image/png, image/webp) and size (5MB max), upload to InsForge Storage
    - Implement `processMeetingNotes(text: string): Promise<CapturedInput>` — extract goals, budgets, timelines
    - Implement `processText(text: string): CapturedInput` — pass-through for plain text
    - Handle file upload failures with inline error + retry option
    - Handle URL analysis failures with inline note + text fallback
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 2.4_

  - [ ]* 4.4 Write property tests for Context Capture Engine
    - **Property 2: File Upload Validation** — accept iff type in {image/jpeg, image/png, image/webp} AND size <= 5MB
    - **Validates: Requirement 2.4**
    - **Property 8: Input Type Detection** — detected type is exactly one of text/url/file/meeting_notes; valid URLs detected as 'url'
    - **Validates: Requirements 4.1, 4.4**

- [x] 5. Checkpoint — Verify core services
  - Ensure Agent Controller and Context Capture Engine work correctly. Ask the user if questions arise.

- [x] 6. Onboarding Chat (Screen 1)
  - [x] 6.1 Implement Onboarding Chat Manager
    - Create `src/services/onboardingChatManager.ts`
    - Implement `startConversation(userId)` — initialize session, Strategy Agent greeting
    - Implement `sendMessage(session, input)` — process input via Context Capture Engine, send to Strategy Agent with conversation history + known context + missing keys, parse structured extractions, persist inferred fields to businesses table, upsert memory entries to business_memory table
    - Create business record on first meaningful extraction with `segment_type: 'A'`
    - Implement `getContextCompleteness(businessId)` — calculate score as (filled required keys / total required keys) × 100, sufficient when >= 70
    - Implement `transitionToWorkspace(businessId)` — carry conversation history forward
    - Define REQUIRED_CONTEXT_KEYS: product_name, product_description, current_goal, preferred_channel, preferred_tone, budget_mode, target_audience, competitor_inspiration
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 5.1, 5.5_

  - [ ]* 6.2 Write property tests for onboarding logic
    - **Property 3: Default Segment Assignment** — new business records have segment_type = 'A'
    - **Validates: Requirement 3.2**
    - **Property 4: Business Memory Uniqueness** — at most one record per (business_id, key) after upserts
    - **Validates: Requirements 3.3, 3.4**
    - **Property 5: Context Completeness Monotonicity** — score after memory addition >= score before
    - **Validates: Requirement 3.5**
    - **Property 6: Context Completeness Calculation** — score = (filled / total) × 100; sufficient iff score >= 70
    - **Validates: Requirement 3.6**

  - [x] 6.3 Build Onboarding Chat UI (Screen 1)
    - Create `src/pages/OnboardingPage.tsx` — full-screen chat interface
    - Create `src/components/ChatBubble.tsx` — message display (user + agent)
    - Create `src/components/ChatInput.tsx` — text input with file drop zone and URL paste detection
    - Create `src/components/WhatIKnowIndicator.tsx` — shows gathered context fields as a sidebar/overlay
    - Create `src/components/ContextCompletenessBar.tsx` — progress bar showing score (0-100)
    - Show transition prompt when completeness >= 70: "What I Know" indicator + "Ready to move to workspace?" button
    - Handle file drop errors inline, URL analysis failures inline
    - Sanitize all user-provided text before display (XSS prevention)
    - _Requirements: 3.1, 3.7, 4.5, 4.6, 2.5_

- [x] 7. Workspace Chat and Interactive Output Panel (Screen 2)
  - [x] 7.1 Implement Workspace Chat Manager
    - Create `src/services/workspaceChatManager.ts`
    - Implement `sendMessage(message)` — continue conversation with Strategy Agent, return chat response + output panel update signal
    - Implement `requestCampaignDirections(businessId)` — trigger Creative Agent for directions
    - Implement `requestPerformanceDiagnosis(campaignId)` — trigger Growth Agent for diagnosis
    - Implement `discussOutputReference(reference: OutputReference)` — inject formatted reference into chat, get Strategy Agent response
    - Implement `triggerWarRoom(topic)` — navigate to Screen 3
    - Maintain single continuous conversation history (no mode switching)
    - _Requirements: 9.4, 12.5_

  - [x] 7.2 Build Workspace layout and chat UI (Screen 2 — Left Panel)
    - Create `src/pages/WorkspacePage.tsx` — split layout: left panel (chat) + right panel (output) + corner badge
    - Create `src/components/WorkspaceChat.tsx` — left panel chat with input area, carries conversation from Screen 1
    - Preserve chat history and output panel state when navigating to/from Screen 3
    - _Requirements: 12.3, 12.4, 12.5_

  - [x] 7.3 Build Interactive Output Panel (Screen 2 — Right Panel)
    - Create `src/components/InteractiveOutputPanel.tsx` — renders content based on `OutputPanelContent` type
    - Create `src/components/output/DirectionCards.tsx` — 2-3 clickable direction cards with what-if estimates, one marked recommended
    - Create `src/components/output/CampaignPackage.tsx` — annotatable campaign assets (hook, caption, CTA, script, visual direction, channel, audience, test plan)
    - Create `src/components/output/AIImagePreview.tsx` — generated image display with placeholder fallback
    - Create `src/components/output/PerformanceDashboard.tsx` — metrics display with selectable metrics for discussion
    - Create `src/components/output/DiagnosisNBA.tsx` — AI diagnosis + next-best-action recommendation cards
    - Create `src/components/output/ResearchFeedView.tsx` — research findings cards sorted by relevance, urgent items highlighted
    - Create `src/components/output/WarRoomSummaryCard.tsx` — summary card from Screen 3 debate
    - Implement click → highlight → comment → inject into chat workflow for all output elements
    - Content updates only on explicit user action (chat message or click), NOT auto-update
    - Handle empty and loading states
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

  - [ ]* 7.4 Write property tests for Interactive Output Panel
    - **Property 21: Interactive Output Panel — User-Driven Updates** — content changes only on explicit user request (chat or click), no auto-updates
    - **Validates: Requirement 9.5**
    - **Property 22: Interactive Output Panel — Annotation Flow** — click/highlight/comment produces valid OutputReference with element type, ID, selected text, comment, formatted reference string
    - **Validates: Requirement 9.3**

- [x] 8. Checkpoint — Verify Screen 1 and Screen 2 core
  - Ensure Onboarding Chat and Workspace Chat + Output Panel render and interact correctly. Ask the user if questions arise.

- [x] 9. Campaign Generator
  - [x] 9.1 Implement Campaign Generator service
    - Create `src/services/campaignGenerator.ts`
    - Implement `generateDirections(businessId)` — call Creative Agent with full business context, parse 2-3 directions with one recommended, create draft campaign record
    - Implement `selectDirection(campaignId, directionIndex)` — call Creative Agent for full asset packaging (hook, caption, CTA, script, visual_direction, recommended_channel, suggested_audience, test_plan), update campaign to 'packaged' status with all asset fields non-null
    - Implement `generateVisualPreview(campaignId)` — call Gemini 3 Pro image generation, upload to campaign-visuals bucket, update campaign record; on failure return placeholder
    - Guard against generation when context completeness < 70
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 7.4, 8.1, 8.2, 8.3, 8.4_

  - [ ]* 9.2 Write property tests for Campaign Generator
    - **Property 10: Campaign Directions Structure** — 2-3 items, exactly one recommended with non-empty reason, each has complete What_If_Simulation
    - **Validates: Requirements 6.1, 6.2, 6.3**
    - **Property 11: Context Sufficiency Guard** — generation rejected when completeness < 70
    - **Validates: Requirement 6.5**
    - **Property 12: Campaign Status Transition Ordering** — draft → packaged → launched only, no backward; packaged has all asset fields non-null
    - **Validates: Requirements 7.3, 7.4**

- [ ] 10. Performance Analyzer
  - [ ] 10.1 Implement Performance Analyzer service
    - Create `src/services/performanceAnalyzer.ts`
    - Implement `getPerformanceSnapshot(campaignId)` — load mocked performance data from DB including channel and audience breakdowns
    - Implement `requestDiagnosis(campaignId)` — load campaign + business + memory + performance, send to Growth Agent for real AI diagnosis, parse whatsWorking/funnelWeakness/explanation, persist to performance record
    - Implement `getRecommendations(campaignId)` — generate 2-3 NBAs sorted by priority ascending, include partner suggestions for 'collaborate' type, persist to performance record
    - _Requirements: 13.1, 13.2, 13.3, 14.1, 14.2, 14.3, 15.1, 15.2, 15.3, 15.4_

  - [ ]* 10.2 Write property tests for Performance Analyzer
    - **Property 14: Diagnosis Completeness** — whatsWorking non-empty, funnelWeakness non-empty, explanation non-empty
    - **Validates: Requirement 14.1**
    - **Property 15: Recommendation Structure and Ordering** — 2-3 items, priority in {1,2,3}, sorted ascending, collaborate type includes PartnerSuggestion
    - **Validates: Requirements 15.1, 15.2, 15.3**

  - [ ] 10.3 Seed mocked performance data
    - Create a seed script or utility to insert mocked performance records for demo campaigns
    - Include channel-level and audience-level breakdowns
    - Ensure all metrics are non-negative, CTR between 0 and 1
    - _Requirements: 13.1, 13.2, 13.3_

- [ ] 11. Checkpoint — Verify Campaign Generator and Performance Analyzer
  - Ensure campaign direction generation, asset packaging, image generation, and performance diagnosis work end-to-end. Ask the user if questions arise.

- [ ] 12. Live Agent Badge and Research Feed
  - [ ] 12.1 Implement Live Agent Research Service
    - Create `src/services/liveAgentService.ts`
    - Implement `fetchFindings(businessId, onlyUnprocessed?)` — query research_feed sorted by relevance_score descending
    - Implement `generateAwayBriefing(findings)` — call Strategy Agent to summarize findings conversationally
    - Implement `markProcessed(findingIds)` — update processed flag to true (one-way transition only)
    - _Requirements: 10.1, 10.3, 10.6, 10.7, 18.1, 18.2, 18.3_

  - [ ] 12.2 Build Live Agent Badge UI
    - Create `src/components/LiveAgentBadge.tsx` — small corner badge in upper-right of Screen 2
    - Display unprocessed count (e.g., "3 new")
    - Pulse/animate when new findings exist
    - On click: expand findings into Interactive Output Panel as research feed cards
    - On finding click: produce OutputReference and inject into chat
    - Badge operates independently of chat — no interruption, pause, or mode-switch
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

  - [ ]* 12.3 Write property tests for Live Agent and Research Feed
    - **Property 19: Research Feed Validation** — type in {competitor, market, trend, news}; relevance_score 0-100; title/summary non-empty; processed = false on creation
    - **Validates: Requirements 18.1, 18.2**
    - **Property 20: Research Feed Processing State Monotonicity** — processed transitions false → true only, never true → false
    - **Validates: Requirement 18.3**
    - **Property 23: Live Agent Badge — Non-Interruption** — chat not interrupted/paused/mode-switched regardless of badge state
    - **Validates: Requirement 10.5**
    - **Property 24: Research Feed Sorting** — findings sorted by relevance_score descending, urgent items highlighted
    - **Validates: Requirement 10.3**

  - [ ] 12.4 Seed pre-populated research feed data
    - Insert sample research_feed entries per business for MVP demo (competitor, market, trend, news types)
    - Include at least one urgent item per business
    - All entries start with processed = false
    - _Requirements: 18.4_

- [x] 13. War Room (Screen 3)
  - [x] 13.1 Implement War Room Manager
    - Create `src/services/warRoomManager.ts`
    - Implement `startDebate(topic, context)` — run initial round: Strategy → Creative → Growth, each agent sees full prior transcript
    - Implement `interject(message)` — incorporate user input, trigger next agent in round-robin order
    - Implement `endDebate()` — Strategy Agent generates WarRoomSummary with key arguments, consensus, actionable outputs, recommendations
    - Implement `pushSummaryToWorkspace(summary)` — store summary in shared state for Screen 2 output panel
    - Ensure transcript grows monotonically (no turns removed or modified)
    - Handle mid-debate agent failures: show completed turns, indicate failed agent, offer "Resume Debate" button
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 17.5_

  - [ ]* 13.2 Write property tests for War Room
    - **Property 17: War Room Debate Ordering** — initial round: exactly 3 turns in Strategy → Creative → Growth order; each prompt includes full prior transcript; user interjections trigger next agent in round-robin
    - **Validates: Requirements 11.2, 11.3, 11.4**
    - **Property 18: War Room Transcript Immutability** — once added, turns are never removed or modified; transcript grows monotonically
    - **Validates: Requirement 11.7**

  - [x] 13.3 Build War Room UI (Screen 3)
    - Create `src/pages/WarRoomPage.tsx` — full-screen three-column layout
    - Create `src/components/warroom/AgentColumn.tsx` — dedicated column per agent (Strategy, Creative, Growth) showing their turns
    - Create `src/components/warroom/UserInputArea.tsx` — bottom input area for user interjections
    - Create `src/components/warroom/DebateSummary.tsx` — final summary view after "End Debate"
    - Add "End Debate" button that triggers summary generation
    - On return to Screen 2: push summary to output panel, restore chat history
    - _Requirements: 11.1, 11.5, 11.6, 12.3, 12.4_

- [ ] 14. Error handling and state preservation
  - [ ] 14.1 Implement global error handling
    - Create `src/services/errorHandler.ts`
    - Implement database write retry (once on network error)
    - Implement auth token refresh + retry on expired token
    - Implement constraint violation → field-level error messages
    - Implement state preservation on any error (conversation, output panel, user input)
    - Sanitize all user-provided text before display (XSS prevention)
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 2.5_

  - [ ]* 14.2 Write property test for state preservation on error
    - **Property 26: State Preservation on Error** — on any error, all user input, conversation state, and output panel state are preserved for retry
    - **Validates: Requirement 17.4**

- [ ] 15. Conversation continuity and final integration
  - [ ] 15.1 Wire conversation continuity across all screens
    - Create `src/contexts/AppContext.tsx` (or extend existing) to hold shared state: current business, conversation history, output panel content, war room summary
    - Ensure Screen 1 → Screen 2 carries conversation history
    - Ensure Screen 2 → Screen 3 preserves chat + output panel state
    - Ensure Screen 3 → Screen 2 restores state + adds war room summary to output panel
    - Single continuous conversation on Screen 2 (no mode switching)
    - _Requirements: 12.1, 12.3, 12.4, 12.5_

  - [ ]* 15.2 Write property test for conversation continuity
    - **Property 25: Conversation Continuity** — Screen 1 → 2 carries history; Screen 2 ↔ 3 preserves chat + output; war room summary available on return
    - **Validates: Requirements 12.1, 12.3, 12.4**

- [ ] 16. Final checkpoint — Full integration verification
  - Ensure all screens work end-to-end: onboarding → workspace → war room → back to workspace. Verify campaign generation, performance diagnosis, live agent badge, and interactive output panel. Ensure all tests pass. Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- For MVP: performance data is mocked, research feed is pre-populated, Segment A is default
- Use Tailwind CSS 3.4 (NOT v4) throughout
- Use InsForge MCP tools for infrastructure (schema, buckets, auth config) and InsForge SDK for application logic
