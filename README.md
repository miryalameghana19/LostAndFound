# The Lost & Found Detective (PS 01)

> **Smart Lost & Found Recovery Platform** — Helping people report lost or found items (with or without photos), pick approximate locations with Google Maps, receive Firebase push & in-app notifications, verify ownership privately, and coordinate safe handovers.

---

## System Architecture

Cleanly separated npm workspace monorepo (`client` + `server` + `tests`):

| Layer | Location | Responsibility |
| :--- | :--- | :--- |
| **Frontend Presentation** | `client/src/` | Dark-first React + TypeScript + Tailwind + Framer Motion UI, route guards, Maps pickers, FCM push registration |
| **Backend API Layer** | `server/src/api/` | Express routes, thin controllers, Zod validators, rate limiters, fail-fast DB guard, Multer + magic-byte upload checks |
| **Auth & Authorization** | `server/src/auth/` | `bcryptjs` password hashing, JWT signing/verification, resource ownership checks |
| **Business Logic** | `server/src/services/` | Item CRUD, match distance enrichment, verification privacy & state machine, notifications & recovery confirmation |
| **Database & Repositories** | `server/src/models/`, `server/src/repositories/` | 9 Mongoose schemas (`User`, `LostItem`, `FoundItem`, `Match`, `Verification`, `Notification`, `Recovery`, `DeviceToken`, `AgentWorkflow`) |
| **Google Integrations** | `server/src/integrations/` | Google Maps geocoding/distance/privacy fuzzing, Firebase Admin FCM + invalid token cleanup, storage provider abstraction |
| **AI & Multi-Agent System** | `server/src/ai/` | Google Gemini (`@google/genai`) vision/NLU client, description recall assistant, and 6 coordinated agents (`Orchestrator`, `VisionIntelligence`, `IntelligentMatching`, `OwnershipVerification`, `Notification`, `RecoveryCoordination`) |
| **Testing** | `tests/` & `server/src/tests/` | Vitest + Supertest (backend) and Vitest + React Testing Library (frontend) |

---

## Google Cloud & Services Setup

### Required Google Cloud APIs
Enable the following APIs in your Google Cloud Console project:
1. **Maps JavaScript API** & **Places API** (frontend interactive map & search)
2. **Geocoding API** (server-side address lookup with 24h cache)
3. **Firebase Cloud Messaging API** (web push notifications)
4. **Cloud Run API**, **Artifact Registry API**, & **Cloud Build API** (container deployment)
5. **Generative Language API (Gemini)** (vision/text extraction, matching, verification & recall assist)

### API Key Restrictions (Security Best Practice)
- **Browser key (`VITE_GOOGLE_MAPS_API_KEY`)**: Restrict by **HTTP referrers** (`http://localhost:5173/*` and your Cloud Run domain `https://<service>.run.app/*`) and restrict to Maps JavaScript API + Places API.
- **Server key (`GOOGLE_MAPS_SERVER_API_KEY`)**: Never exposed to browser; restrict to **Geocoding API** (and IP-restrict if running from fixed egress).

### Firebase Cloud Messaging Setup
1. Create a Firebase project (or link your Google Cloud project).
2. Add a **Web App** in Project Settings → General and copy the `VITE_FIREBASE_*` keys plus your Web Push **VAPID key** (`VITE_FIREBASE_VAPID_KEY`).
3. Generate a Service Account private key in Project Settings → Service Accounts and set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` in `.env` / Cloud Run secrets.
4. Keep in-app notifications active even if a user denies browser notification permissions or Firebase keys are unset.

---

## Local Setup & MongoDB Atlas Configuration

```bash
npm install
cp .env.example .env
```

Configure `.env` with:
- `MONGODB_URI`, `JWT_SECRET` (16+ chars), `CLIENT_URL`, `ALLOWED_ORIGINS`
- `GEMINI_API_KEY`, `GEMINI_MODEL_VISION`, `GEMINI_MODEL_TEXT`
- `GOOGLE_MAPS_SERVER_API_KEY`, `VITE_GOOGLE_MAPS_API_KEY`
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `VITE_FIREBASE_*`
- For local development, keep `STORAGE_PROVIDER=local`; uploaded files are local-only and ephemeral.

Start locally:
```bash
npm run dev           # Backend (http://localhost:8080) + Frontend (http://localhost:5173)
npm run typecheck
npm run test          # Runs server + client Vitest suites
npm run build
```

---

## Persistent Image Storage & Google Cloud Run

Cloud Run's local filesystem is ephemeral. Before deployment, create a Cloud Storage bucket and configure the Cloud Run service account with permission to create, read, and delete objects. Set `STORAGE_PROVIDER=gcs` and `GCS_BUCKET_NAME` in the runtime environment. The current report API returns direct `storage.googleapis.com` image URLs, so the bucket's public-read policy must be limited to report images that are safe to display publicly. Do not upload sensitive ID documents or other private images.

The [Dockerfile](./Dockerfile) builds a multi-stage Node 22 Alpine image serving the API and compiled React SPA on `0.0.0.0:$PORT` (default `8080`), with `/api/v1/health` checks and production CSP headers. Production startup rejects local storage and requires a configured GCS bucket. The health endpoint reports the selected storage provider and whether the GCS provider/bucket is configured; it does not verify IAM permissions or bucket access.

1. **Authenticate & set project**:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_GCP_PROJECT_ID
   ```
2. **Build & deploy from source**:
   ```bash
   gcloud run deploy lostfound-detective \
     --source . \
     --region us-central1 \
     --allow-unauthenticated \
     --port 8080 \
     --set-env-vars "NODE_ENV=production,CLIENT_URL=https://YOUR_CLOUD_RUN_URL,ALLOWED_ORIGINS=https://YOUR_CLOUD_RUN_URL"
   ```
   *(Attach `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and any Maps/Firebase secrets via Google Secret Manager `--set-secrets`. Set `STORAGE_PROVIDER=gcs` and `GCS_BUCKET_NAME`; grant the Cloud Run service account the required bucket permissions. Never commit secrets.)*
   *(Note: Pass `VITE_*` build-time variables during container build or via Cloud Build args so Vite embeds public browser keys.)*
3. **MongoDB Atlas Network Access**: Configure MongoDB Atlas network allowlist securely (e.g., Serverless VPC Access / Cloud NAT static egress IP, or temporary restricted CIDR) before verifying `/api/v1/health`.
4. **Verify live deployment**: Visit `https://YOUR_CLOUD_RUN_URL/api/v1/health` and confirm `databaseConnected: true`, `mapsConfigured`, and `firebaseConfigured`.

---

## Public vs. Protected Routes & API Summary
- **Public UI**: `/`, `/login`, `/sign-in`, `/register`
- **Protected UI**: `/dashboard`, `/report-lost`, `/report-found`, `/edit-report/:reportType/:id`, `/matches`, `/matches/:id`, `/verify/:matchId`, `/notifications`, `/recovery/:matchId`
- **Key Endpoints (`/api/v1`)**:
  - `GET /health`
  - `GET /ai/status`, `GET /ai/recall-questions`, `POST /ai/describe-assist`, `POST /ai/investigate/:reportType/:reportId`, `GET /ai/workflows`, `GET /ai/workflows/:workflowId`
  - `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
  - `GET|POST /lost-items`, `GET|PATCH|DELETE /lost-items/:id` *(supports edit history, photo add/replace/remove, AI/match invalidation & refresh)*
  - `GET|POST /found-items`, `GET|PATCH|DELETE /found-items/:id` *(supports edit history, photo add/replace/remove, AI/match invalidation & refresh)*
  - `GET /locations/status`, `GET /locations/geocode`, `GET /locations/nearby-items`
  - `GET /notifications`, `GET /notifications/push-status`, `POST|DELETE /notifications/tokens`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`
  - `GET /matches`, `GET /matches/:id`, `POST /matches/:id/feedback`
  - `GET|POST /verifications`, `GET /verifications/:id`, `POST /verifications/:id/submit`, `POST /verifications/:id/retry`, `PATCH /verifications/:id/status`
  - `GET|POST /recoveries`, `GET|PATCH /recoveries/:id`

---

## Authentication Flow & Light/Dark Theme System
1. **Register (`POST /api/v1/auth/register`)**: Validates `name`, `email`, `password` (min 8 chars, letter + number), checks for duplicate email (`409`), hashes password with `bcryptjs`, saves user to MongoDB (`lostfound_detective`), and redirects to `/login` with a success message **without automatically logging the user in**.
2. **Login (`POST /api/v1/auth/login`)**: Verifies DB availability (`503` if down), checks bcrypt hash (`401` on bad credentials), issues a signed JWT, and opens `/dashboard`.
3. **Session & Logout**: Refresh restores the authenticated user via `GET /api/v1/auth/me`; invalid/expired tokens (`401`) are cleared cleanly. Logging out clears the session token and redirects to `/`.
4. **Light Mode & Dark Mode (`ThemeContext`, `tokens.css`, `theme-init.js`)**: Defaults to **Light Mode** (`#F8FAFC` / `#FFFFFF` / `#0F172A` / `#2563EB`), toggles instantly to **Dark Mode** (`#0F172A` / `#1E293B` / `#FFFFFF` / `#3B82F6`) via the navbar Sun/Moon button on desktop & mobile, persists `lfd_theme` in `localStorage` across refreshes and logouts, and initializes synchronously before paint via `/theme-init.js`.

