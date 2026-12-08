# Implementation Roadmap — The Lost & Found Detective

This roadmap breaks down the build into focused, verifiable phases designed for high-quality hackathon execution.

---

## Phase 1: Foundation & Architecture (Completed)
- [x] Inspect workspace and initialize single `main` Git branch
- [x] Establish 8-layer modular monorepo (`client` + `server`)
- [x] Configure strict TypeScript, Tailwind CSS, Vite, Express, and Vitest
- [x] Create `.gitignore`, `.env.example`, `Dockerfile`, `README.md`, `ROADMAP.md`, and `HACKATHON_EVALUATION_CHECKLIST.md`
- [x] Establish dark-first design tokens (midnight canvas, electric violet/indigo/cyan accents, glassmorphism, typography, motion presets)
- [x] Implement initial backend `/api/v1/health` endpoint, validated env config, and baseline integration test

---

## Phase 2: Core Domain, Database, Auth & Reporting Flow
- [ ] **Database Models & Repositories (`server/src/models`, `server/src/repositories`)**
  - `User`, `ItemReport` (lost/found, optional images, GeoJSON coordinates, timestamp, distinctive traits, hidden verification cues), `MatchCandidate`, `VerificationSession`, `Notification`
  - Geospatial `2dsphere` index + compound category/status/timestamp indexes
- [ ] **Authentication & Security (`server/src/auth`, `server/src/api/middlewares`)**
  - Register / Login / Current User endpoints with bcrypt hashing and JWT
  - Zod schema validation on all inputs, rate limiting, and safe image upload handling (MIME + size validation)
- [ ] **Item Reporting API & UI (`client/src/pages`, `server/src/api`)**
  - Report Lost Item (photo strictly optional) and Report Found Item flows
  - Interactive Google Maps location picker + live feed/dashboard views

---

## Phase 3: Multimodal AI & Coordinated Multi-Agent System
- [ ] **Gemini Client & Structured Output Schemas (`server/src/ai/geminiClient.ts`)**
- [ ] **Specialized Agents (`server/src/ai/agents/`)**
  - `IntakeVisionAgent`: analyzes optional photos + descriptions into normalized traits, tags, and private verification cues
  - `MatchingAgent`: evaluates text-to-text, image-to-image, and text-to-image similarity combined with category, timestamp, and geospatial proximity
  - `VerificationAgent`: generates ownership challenge questions from hidden distinctive traits and scores claimant responses without leaking clues
  - `NotificationAgent`: composes actionable match & recovery status alerts
- [ ] **Detective Orchestrator (`server/src/ai/orchestrator.ts`)**
  - Coordinates agent execution, logs transparent reasoning trace (for UI detective console), and persists match candidates

---

## Phase 4: Ownership Verification, Maps Visualization & Notifications
- [ ] **Verification Challenge Flow (Frontend + Backend)**
  - Interactive verification drawer/modal where claimants answer agent-generated questions
  - Strict state machine (`open` → `potential_match` → `verification_pending` → `verified` → `recovered` / `rejected`)
- [ ] **Google Maps Platform Integration**
  - Interactive dark-themed map showing lost/found pins, search radius circles, and probable recovery corridors
- [ ] **Notifications & Recovery Tracking**
  - Real-time in-app notification center + optional Firebase Cloud Messaging push alerts
  - Recovery timeline & detective agent activity feed

---

## Phase 5: Hardening, Testing, Accessibility & Cloud Run Deployment
- [ ] Comprehensive Vitest unit tests (matching scoring, verification guardrails, auth, validators) and Supertest API integration tests
- [ ] Accessibility audit (WCAG contrast, keyboard navigation, ARIA labels, semantic landmarks, reduced motion support)
- [ ] Security audit (secret scan, CORS, Helmet headers, upload validation)
- [ ] Verify total tracked repository size < 10 MB and single `main` branch
- [ ] Build & deploy container to **Google Cloud Run**, verify live URLs, and finalize demo script
