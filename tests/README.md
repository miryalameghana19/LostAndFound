# Testing Guide — Lost & Found Detective

## Testing Frameworks
- **Frontend**: `Vitest` + `React Testing Library` (`@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`) + `jsdom`
- **Backend**: `Vitest` + `Supertest` (testing Express routes, MongoDB connection guards, Google Maps/Firebase mocks, Zod validation, JWT auth, rate-limit headers, Multer + magic-byte upload checks, and service state machines)

---

## Folder Structure

```text
tests/
├── README.md
├── frontend/
│   ├── setup.ts
│   ├── components/
│   │   ├── imageUpload.test.tsx          # Image upload preview, removal, invalid format rejection
│   │   ├── mapsAndPush.test.tsx          # LocationPicker, geolocation denial, Maps fallback, FCM permission states
│   │   └── theme.test.tsx                # Light default, Dark switch, localStorage persistence, logout preservation
│   ├── forms/
│   │   ├── aiAssistAndWorkflows.test.tsx # AI recall prompts, apply/revert draft, dashboard workflows, live match score breakdown
│   │   ├── authForms.test.tsx            # Register -> Sign In (no auto-login), Sign In -> Dashboard, 503 DB handling
│   │   ├── editAndReverify.test.tsx      # Edit published reports (private clue protection, audit trail) & re-verification retry UI
│   │   └── reportForms.test.tsx          # Lost & Found validation + photo-optional submissions
│   └── pages/
│       ├── landingAndRouting.test.tsx    # Public landing page, route guards (/login, /dashboard), logout -> /, 404, a11y
│       └── workflowPages.test.tsx        # Authenticated matches, verification, notifications, dashboard empty states
└── backend/
    ├── ai/
    │   └── agentsAndOrchestrator.test.ts # Gemini SDK schema/error handling, 6 agents, orchestrator workflows, private cues & routes
    ├── config/
    │   └── database.test.ts              # URI validation, dbName resolution, connect/fail/disconnect, 503 guard, health DB state
    ├── integrations/
    │   └── googleServices.test.ts        # Maps Haversine/fuzzing/cache/503, FCM token CRUD, invalid token cleanup
    ├── routes/
    │   ├── auth.test.ts                  # Register (no token), duplicate email, login, wrong/missing user, 503 DB error, JWT, rate-limit, logout
    │   ├── editAndReverification.test.ts # Ownership re-verification retries/limits, report edit authorization, match invalidation & refresh
    │   ├── lostAndFoundItems.test.ts     # Protected CRUD with/without image, magic-byte check, ownership 403 & additionalInfo redaction
    │   └── notifications.test.ts         # Retrieve notifications, mark read, cross-user 403 check
    ├── controllers/                      # Reserved for controller-specific unit tests
    └── services/
        └── verificationAndRecovery.test.ts # Auto-approval prevention, answer privacy, recovery dual-confirm

server/src/tests/
└── health.test.ts                        # GET /api/v1/health & 404 JSON error contract
```

---

## Commands to Run Tests

```bash
npm run test:server
npm run test:client
npm run test
```

## Latest Executed Results
- **Backend (`npm run test:server`)**: **9 test files, 42/42 tests passed**.
- **Frontend (`npm run test:client`)**: **9 test files, 26/26 tests passed**.
