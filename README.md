# Kasasiro Connect — Kampala Waste Collection, Sorting & Recycling Platform

> **Sort it. Send it. Earn from it.**

**Kasasiro Connect** links Kampala **households & small businesses**, **local boda & bicycle collectors**, and **paying recyclers** while teaching clean waste sorting through interactive lessons, quizzes, and redeemable perks.

## Key Features

1. **Role-Based Onboarding & Phone-First Quick Start**:
   - Visual role picker (**Household**, **Collector**, **Recycler**), Uganda phone-number quick start, **Google Sign-In** (Firebase Auth), and instant Kampala demo accounts.
2. **Household Home & 3-Step Pickup Wizard**:
   - Big sunny-yellow **Request Pickup** action, active 4-stage timeline tracker (`Requested` → `Accepted` → `On the way` → `Collected`), points balance & level ring (`Seedling` → `Sorter` → `Eco Champion`), and next sorting lesson card.
   - 3-step pickup wizard (`What waste` → `Where & when` → `Confirm`) with icon waste chips, photo compression upload, Kampala area selector, and interactive OpenStreetMap/Leaflet pin.
3. **Collector Dashboard (Map & List)**:
   - Earnings & route summary, List/Map toggle, distance (`km` from collector parish) and weight badges, one-tap accept, inline weigh-in & sorted verification, and buyer delivery suggestions.
4. **Recycler Directory & Live UGX/kg Rates**:
   - Material filter chips, UGX/kg price cards, map view, one-tap WhatsApp contact links, and recycler rate editor.
5. **Rewards + Learn Hub**:
   - Progress ring & tier progression (`Seedling` > `Sorter` > `Eco Champion`).
   - Color-coded waste-sorting bin cards (`Plastic`, `Paper`, `Glass`, `Metal`, `Organic`, `E-Waste`, `Hazardous`) with Do/Don't tips and Kampala destination guidance.
   - Graded lesson quizzes with instant explanations, celebratory CSS confetti on passing, achievement badges, area leaderboard, and instant mocked vouchers.
   - *Note*: Starter Luganda labels are marked `[Luganda review]` for native-speaker verification.
6. **Impact Dashboard & Shareable Social Card**:
   - Live kg collected, pickups completed, sorted recycling rate %, Kampala parish bar charts, material mix, and a one-tap copyable social impact card.

## Design System

- **Brand Palette**:
  - Primary Deep Green: `#1B7F3B` (`--color-kc-green`)
  - Accent Sunny Yellow: `#FFC72C` (`--color-kc-yellow`, paired with `#1F2937` text for WCAG AA contrast)
  - Charcoal Ink: `#1F2937` (`--color-kc-charcoal`)
  - Soft Off-White Canvas: `#F8FAF5` (`--color-kc-canvas`)
  - Terracotta Alert / Hazardous: `#D9622B` (`--color-kc-terracotta`)
  - Full **Dark Mode** persisted in `localStorage` (`kasasiro-theme`).
- **Typography**: `Poppins` (headings), `Inter` (body copy), `JetBrains Mono` (`tabular-nums` weights, distances, and UGX rates).
- **Kampala Craft Accents**: Custom SVG pin-and-loop `Logo`, `BodaIcon`, `MatookeBasketIcon`, and geometric Ankole-inspired accent bands (`.ankole-border-top`).
- **Shared Component Library (`src/components/ui/`)**: `Button`, `Card`, `Chip`, `Badge`, `ProgressRing`, `Stepper`, `Timeline`, `BottomNav`, `Toast`, `EmptyState`, `Modal`, `Skeleton`, `Logo`.
- **Accessibility & Low-Data**: Minimum `48px` touch targets, `3px` yellow `:focus-visible` outlines, icon + label pairings, skeleton loaders, compressed client image uploads, and lightweight CSS animations.

## Architecture & Environment Variables

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Leaflet (OpenStreetMap free tiles)
- **Backend**: Express (`server.ts`) + Drizzle ORM + PostgreSQL (`src/db/schema.ts`)
- **Auth**: Firebase Auth ID tokens + server-signed HMAC demo sessions (`Authorization: Bearer`)
- **AI Assistant ("Kasa")**: Server-side streaming SSE endpoint (`POST /api/chat`), provider-agnostic LLM wrapper (`src/server/kasaLlm.ts`), dedicated prompt (`src/server/kasaPrompt.ts`), and session-scoped tools (`src/server/kasaTools.ts`)
- **RLS Reference**: Complete PostgreSQL DDL + Row-Level Security policies (including `chat_sessions`, `chat_messages`, and `chat_analytics`) are included in `supabase/schema.sql`.

### Environment Variables

- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (managed by Cloud SQL in AI Studio)
- `SESSION_SECRET` (optional; falls back to an in-memory 32-byte random secret at runtime)
- `GEMINI_API_KEY` (default server-side AI key), plus optional provider-agnostic overrides: `LLM_PROVIDER` (`gemini` | `openai`), `LLM_API_KEY`, `LLM_MODEL` (defaults to `gemini-4-hydrogen`)
- `APP_URL` (documented in `.env.example`)

## Kasa In-App AI Assistant

- **Purpose**: Role-aware guide for navigation, waste sorting (grounded strictly in the `lessons` table), personal pickup/points checks, and Kampala recycler discovery in English or Luganda (`[Luganda review]`).
- **UI**: Floating **Ask Kasa** trigger above the mobile bottom nav opening a mobile bottom sheet / desktop side panel with streaming replies, role/screen quick-reply chips, optional Web Speech API voice input, copy button, WhatsApp support fallback, `Esc` + focus trap, and **Delete my chat**.
- **Security & Safety**:
  - User ID is derived solely from the server session—collectors and recyclers never receive household phone numbers or exact addresses.
  - Prompt-injection & off-topic guardrails (`detectPromptInjection`, `detectOffTopicRequest`) + hazardous waste rules (no burning/dumping; KCCA/NEMA licensed disposal only).
  - Sliding-window rate limit (`20` messages per `10` minutes), `500`-char input cap, and anonymized `chat_analytics` surfaced on the Impact dashboard.

## Local Commands

```bash
npm install
npm run lint
npm run build
npm run dev
```

Run unit tests (core rules + Kasa assistant):

```bash
npx --yes tsx --test src/lib/takaRules.test.ts src/lib/kasaRules.test.ts
```

## 2-Minute Demo Script

1. **Landing & Household Flow (0:00 – 0:45)**:
   - Explore the Landing hero (`Sort it. Send it. Earn from it.`), toggle dark mode in the header, and tap **Request Pickup (Household)** or sign in via **Phone Quick Start**.
   - Tap **Request Pickup** to open the 3-step wizard: select *Plastic (PET / HDPE)* + `8` kg → choose *Wandegeya*, add landmark *"Katanga Stage green gate"*, adjust map pin → **Confirm Pickup Request**.
   - Track the request on the 4-stage `Timeline` (`Requested` → `Accepted` → `On the way` → `Collected`).
2. **Collector Flow (0:45 – 1:15)**:
   - Open **Switch Role / Account**, select **Demo collector** (*Moses Kato · Kikoni*), toggle **Map** / **List**, inspect distance (`km`) and weight badges, click **Accept Pickup**, then **Mark Collected & Enter Weight** (`8.5` kg) to award points.
3. **Recycler Directory & Learn/Rewards (1:15 – 1:45)**:
   - Open **Recyclers**, filter by *Plastic*, check UGX/kg rates and WhatsApp links.
   - Open **Learn**, inspect color-coded bin cards, pass a quiz for confetti + bonus points, and redeem a mocked perk voucher.
4. **Impact Dashboard (1:45 – 2:00)**:
   - Open **Impact** to check Kampala parish charts and click **Copy Social Impact Card**.
