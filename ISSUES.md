# Kasasiro Connect — Live & Local QA Audit (`ISSUES.md`)

**Audited Live URL:** `https://aditech-191.github.io/Kasasiro-Connect-/`  
**Audit Date:** 2026-12-10  
**Local Build / Lint / Test Baseline:**
- `npm run build` (`vite build`): Passed (`1701` modules, `dist/assets/index-D4MXQn5F.js` `887.08 kB`, `gzip: 247.48 kB`). Emits warning: `__dirname` is unsupported with native configLoader (`vite.config.ts:22`).
- `npm run lint` (`tsc --noEmit`): Passed with `0` errors.
- Unit tests (`npx --yes tsx --test src/lib/takaRules.test.ts src/lib/kasaRules.test.ts`): `15/15` passed.

**Live Lighthouse (Mobile) Scores:**
- Performance: **82** (`FCP 2.3s`, `LCP 4.0s`, `TTI 6.1s`, render-blocking Google Fonts `783ms`, unused JS `166 KiB`)
- Accessibility: **95** (`color-contrast` failure: `#1B7F3B` on `#E8EFE5` = `4.32:1` < `4.5:1`)
- Best Practices: **96** (`errors-in-console` failed due to 16+ HTTP `404`/`405` errors)
- SEO: **100**

**Live Playwright Viewport Matrix (`https://aditech-191.github.io/Kasasiro-Connect-/`):**
| Viewport | Horizontal Overflow (`scrollWidth > innerWidth`) | Broken Images | Console Errors |
|---|---|---|---|
| `360x640` | **FAIL** (`33,066px > 360px`) | 1 (hero `404`) | 11+ |
| `390x844` | **FAIL** (`33,066px > 390px`) | 1 (hero `404`) | 11+ |
| `768x1024` | **FAIL** (`33,074px > 768px`) | 1 (hero `404`) | 11+ |
| `1280x800` | **FAIL** (`33,074px > 1280px`) | 1 (hero `404`) | 11+ |
| `1920x1080` | **FAIL** (`33,394px > 1920px`) | 1 (hero `404`) | 11+ |

---

## Critical

1. **[CRIT-01] Static GitHub Pages hosting breaks all `/api/*` endpoints (`404`/`405`) and locks every role workflow**
   - **Where:** `src/lib/api.ts`, `src/App.tsx`, `src/components/KasaAssistant.tsx`
   - **Evidence:** On `https://aditech-191.github.io/Kasasiro-Connect-/`, `GET /api/pickups`, `/api/recyclers`, `/api/learn`, `/api/rewards`, `/api/impact` all return HTTP `404` HTML (`https://aditech-191.github.io/api/...`), and `POST /api/auth/demo` + `POST /api/chat` return HTTP `405` (`Unable to reach Kasa (405)`). Role views (`Household`, `Collector`, `Recycler`) and `Impact` dashboard cannot load or mutate data on GitHub Pages.
   - **Fix:** Add a static/Supabase runtime adapter (`VITE_STATIC_MODE` / `.github.io` auto-detection + optional `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`) with `localStorage`-persisted demo state so all role flows work offline/static on GitHub Pages, plus a Supabase Edge Function (`supabase/functions/kasa-chat/index.ts`) for serverless Kasa AI calls without exposing secrets.

2. **[CRIT-02] Root-relative image paths (`/src/assets/images/*.jpg`) fail with `404` under `/Kasasiro-Connect-/`**
   - **Where:** `src/components/LandingSection.tsx:66`, `src/components/LearnRewardsView.tsx:297`, `src/components/ImpactDashboard.tsx:233`, `index.html:12`
   - **Evidence:** Live requests hit `https://aditech-191.github.io/src/assets/images/kampala_hero_collection_1796937169963.jpg` (`404`) and `.../sorting_station_preview_1796937169617.jpg` (`404`), forcing fallback boxes everywhere. Also missing `manifest.webmanifest` and `og:image`.
   - **Fix:** Bundle images via Vite ES imports so asset URLs automatically respect Vite `base` (`/Kasasiro-Connect-/`), add `public/manifest.webmanifest` and `public/og-card.svg` (or `.png`), and use `%BASE_URL%` / relative asset paths in `index.html`.

3. **[CRIT-03] Refresh and deep-link navigation under `/Kasasiro-Connect-/*` returns GitHub Pages `404`**
   - **Where:** `public/404.html` (missing), `src/App.tsx` (in-memory tab state only)
   - **Evidence:** Opening `https://aditech-191.github.io/Kasasiro-Connect-/recyclers` returns HTTP `404 · Page not found · GitHub Pages`.
   - **Fix:** Add `public/404.html` SPA redirect fallback for GitHub Pages AND hash/path sync (`#/pickups`, `#/recyclers`, `#/learn`, `#/impact`) so refreshing or deep-linking any view restores the target tab cleanly.

4. **[CRIT-04] Raw `<!DOCTYPE html>` 404 HTML dumped into UI error banner, causing `33,000px+` horizontal overflow across all viewports**
   - **Where:** `src/lib/api.ts:40-56`, `src/App.tsx:474-484`
   - **Evidence:** `apiRequest()` stores raw `<!DOCTYPE html>...<img src="data:image/png;base64,...">` as `error`, and the `div[role="alert"]` lacks `break-all` / `overflow-hidden`, stretching `documentElement.scrollWidth` to `33,066px–33,394px` at every viewport (`360px` to `1920px`).
   - **Fix:** Detect HTML / non-JSON error responses in `apiRequest()` and surface clean human-readable messages; add `overflow-x-clip` / `break-words min-w-0` safety on alert banners and app root.

---

## High

5. **[HIGH-01] Missing GitHub Actions deployment workflow & build-time `base` / env injection**
   - **Where:** `vite.config.ts`, `.github/workflows/deploy-pages.yml` (missing)
   - **Evidence:** `vite.config.ts` does not configure `base: '/Kasasiro-Connect-/'` for GitHub Pages builds, and there is no CI workflow injecting `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, or `VITE_KASA_EDGE_FUNCTION_URL` secrets.
   - **Fix:** Configure `base` in `vite.config.ts` (using `import.meta.dirname` to eliminate the Vite 8 `__dirname` warning), and add `.github/workflows/deploy-pages.yml` with Actions secrets injection.

6. **[HIGH-02] Lighthouse Accessibility `color-contrast` failure (`4.32:1` < `4.5:1`)**
   - **Where:** `src/components/LandingSection.tsx:73-77`, `src/components/LearnRewardsView.tsx:304-308`
   - **Evidence:** `#1B7F3B` text on `#E8EFE5` background yields `4.32:1` contrast (below WCAG AA `4.5:1` for normal/16px text).
   - **Fix:** Darken text on `#E8EFE5` surfaces to `#14632D` (`> 6.1:1`) and audit secondary muted labels (`#4B5563`, `#D9622B` -> `#B84B1B` where needed for small text).

7. **[HIGH-03] Lighthouse Mobile Performance score `82` (< `90` target): monolithic `887 kB` JS bundle + render-blocking Google Fonts (`783ms`)**
   - **Where:** `src/App.tsx`, `vite.config.ts`, `index.html`
   - **Evidence:** All workspace views, Leaflet (`~150 kB`), and Firebase SDK load upfront on initial render (`LCP 4.0s`, `TTI 6.1s`, `166 KiB` unused JS), and `<link href="https://fonts.googleapis.com/...">` blocks first paint (`783ms`).
   - **Fix:** Lazy-load secondary views (`CollectorWorkspace`, `RecyclersDirectory`, `LearnRewardsView`, `ImpactDashboard`, `KampalaMap`, `KasaAssistant`) with `React.lazy` + `Suspense`, configure `manualChunks` (`leaflet`, `firebase`, `lucide`), defer Google Fonts stylesheet (`media="print" onload="this.media='all'"` + `<noscript>`), and add explicit `width`/`height` + `fetchPriority="high"` on the hero image.

8. **[HIGH-04] Auth modal state not synchronized on profile changes & lacks email/password signup/login options**
   - **Where:** `src/components/AuthPanel.tsx:77-83`, `src/App.tsx:208-268`
   - **Evidence:** `AuthPanel` initializes `useState` once on mount, so switching demo users (`Sarah` -> `Moses`) leaves stale `nameInput`/`phoneInput`/`selectedRole` values in the modal form. Also, no session persistence exists across refresh for Demo/Phone login (only in-memory token), and no explicit Sign-up / Sign-in mode toggle with inline field validation exists.
   - **Fix:** Sync `AuthPanel` form fields via `useEffect` whenever `currentProfile` or `isOpen` changes, support persistent session restore across page refresh in static/demo mode, and add inline validation + proper `autocomplete` / `inputMode` attributes.

---

## Medium

9. **[MED-01] Header, navigation, and chip touch targets below `48px` minimum**
   - **Where:** `src/App.tsx:418-468`, `src/components/ui/Chip.tsx:26`, `src/components/KasaAssistant.tsx:408-435,563`
   - **Evidence:** Playwright detected header brand link (`28px` height), dark mode toggle (`40x40`), desktop nav tabs (`40px`), sign-in button (`40px`), and mobile Kasa header/chip controls (`40–44px`) under `48px`.
   - **Fix:** Enforce `min-h-[48px]` (and `min-w-[48px]` for icon buttons) on interactive controls while keeping total mobile sticky header height compact (`56px`).

10. **[MED-02] Mobile safe-area insets, `100dvh`, and Kasa launcher overlap**
    - **Where:** `src/components/ui/Modal.tsx`, `src/components/ui/BottomNav.tsx`, `src/components/KasaAssistant.tsx`
    - **Evidence:** Modals use `max-h-[92vh]` instead of `92dvh` with `env(safe-area-inset-bottom)` padding; `Ask Kasa` floating button overlaps footer/Step 03 card copy on desktop and sits fixed on forms; mobile bottom nav lacks `pb-[env(safe-area-inset-bottom)]`.
    - **Fix:** Use `dvh` sizing + safe-area insets (`env(safe-area-inset-bottom)`), give `main` extra bottom padding so Kasa never covers bottom content, and ensure Kasa opens as a `100dvh`-aware bottom sheet without overlapping inputs/nav.

11. **[MED-03] Responsive typography (`clamp`), missing explicit image `width`/`height` + `loading="lazy"`, and `tel` / `numeric` `inputMode` attributes**
    - **Where:** `src/components/LandingSection.tsx`, `src/components/ImpactDashboard.tsx`, `src/components/LearnRewardsView.tsx`, `src/components/HouseholdWorkspace.tsx`, `src/components/AuthPanel.tsx`
    - **Evidence:** Hero `h1` uses fixed breakpoint classes instead of fluid `clamp()`, images omit `width`/`height` attributes (CLS risk) and `loading="lazy"` on below-the-fold images, and numeric/phone inputs omit `inputMode="tel"` / `inputMode="decimal"` and `autoComplete` attributes.
    - **Fix:** Apply fluid `clamp()` scale on display headings, add explicit `width`/`height` + `loading="lazy"` on below-the-fold images, and set `inputMode` / `autoComplete` on all phone, name, and weight inputs.

12. **[MED-04] Missing Playwright E2E test suite covering all 5 viewports and core role journeys**
    - **Where:** Project tests (`src/lib/*.test.ts` only cover pure functions)
    - **Evidence:** No automated Playwright regression suite verifies the 5 viewports (`360x640`, `390x844`, `768x1024`, `1280x800`, `1920x1080`) or end-to-end Household -> Collector -> Recycler -> Learn/Quiz -> Rewards -> Impact -> Kasa journeys.
    - **Fix:** Add an automated Playwright E2E + responsive matrix verification script (`tests/e2e.mjs` / `npm run test:e2e`) and verify all 5 viewports pass with zero console/network errors.

---

## Low

13. **[LOW-01] Vite 8 native config warning (`__dirname`) and missing `theme-color` / PWA manifest links**
    - **Where:** `vite.config.ts:22-23`, `index.html`
    - **Evidence:** `vite build` warns about `__dirname` (`Use import.meta.dirname instead`). `index.html` lacks `<link rel="manifest">`, `<meta name="theme-color">`, and `<meta property="og:image">`.
    - **Fix:** Replace `__dirname` with `import.meta.dirname` in `vite.config.ts` and add manifest + theme-color + OG image metadata.

14. **[LOW-02] Footer links / legal & language disclosure clarity on narrow `320px–360px` viewports**
    - **Where:** `src/App.tsx:590-593`
    - **Evidence:** On desktop `1280x800`, the floating `"Ask Kasa"` button covers the right side of the footer text (`English & Luganda [Luganda review]`) at scroll bottom.
    - **Fix:** Add right/bottom clearance (`md:pr-36` or `pb-24`) on the footer so Kasa never covers footer copy.
