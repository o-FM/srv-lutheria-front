# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Mobile-first front-end for luthier workshops ("Oficina Luthier"): service orders (OS) with photos and quotes, customers and instruments, stock with barcode scanning, a workbench mode and a password-less customer portal. React 19 + TypeScript + Vite + Tailwind CSS v4. UI text, docs and comments are in Portuguese (pt-BR). The backend lives in a separate repo (`srv-lutheria`, Spring Boot), but **this front-end is not wired to it yet** (see "Backend integration status").

The project started as a Google AI Studio prototype. That explains the package name (`react-example`) and the `DISABLE_HMR` switch in `vite.config.ts` (do not remove it). The AI Studio leftovers (`metadata.json`, `@google/genai`, `GEMINI_API_KEY`) and `bun.lock` were removed.

## Commands

```bash
npm ci              # install (package-lock.json is the only lockfile)
npm run dev         # tsx server.ts → Express + Vite middleware on http://127.0.0.1:3000
npm run lint        # tsc --noEmit + oxlint (react hooks + jsx-a11y; warnings fail). No Prettier.
npm test            # vitest run (tests under src/**/*.test.ts and server/**/*.test.ts)
npm run build       # vite build → dist/
npm start           # tsx server.ts --production → serves dist/ (refuses to start with demo users unless ENABLE_DEMO_AUTH=true)
npm run clean       # removes dist/
```

- Tests use **Vitest** (`vitest.config.ts`, `npm test`; `npm run test:watch` while developing). Pure logic lives in `src/domain` and `src/utils` so it can be tested without React.
- "Done" today means `npm run lint`, `npm test` and `npm run build` all pass. `tsconfig.json` has `noUnusedLocals`/`noUnusedParameters` on.
- Lint is **oxlint** (`.oxlintrc.json`), not ESLint: `typescript@7` (native compiler) has no JS API, which `typescript-eslint` requires. Silence a rule only with `// oxlint-disable-next-line <rule> -- <reason>`.

### Demo users (seeded in `server/users.ts`, in memory, reset on restart)

| Persona | Role | Login | CPF | Password |
|---|---|---|---|---|
| Armando | `luthier` (admin/owner) | `armando.luthier@oficina.com` | `123.456.789-09` | `Luthier@2026` |
| Mariana | `atendente` (front desk) | `mariana.balcao@oficina.com` | `234.567.890-92` | `Balcao@2026` |
| Lucas | `cliente` (customer) | `lucas.silveira@guitar.com` | `321.654.987-91` | `Cliente@2026` |

Login accepts the e-mail or the CPF (digits or masked); the CPFs are valid. Five wrong passwords lock that identity for 15 min (the login screen then disables the button for the countdown; reload to try another account).

### Server environment (read by `server/config.ts`; no `.env` is loaded, set them in the shell)

| Variable | Default | Effect |
|---|---|---|
| `HOST` / `PORT` | `127.0.0.1` / `3000` | Listen address. |
| `NODE_ENV=production` or `--production` | off | Serves `dist/` and sends the CSP header. |
| `ENABLE_DEMO_AUTH` | unset | Must be `true` to start in production with the demo users. |
| `TRUST_PROXY` | `false` | Passed to `app.set('trust proxy')` behind a reverse proxy (e.g. `1`). |
| `DISABLE_HMR` | unset | `true` disables Vite HMR/watch (AI Studio leftover; keep it). |
| `BACKEND_URL` | unset | Turns on the `/backend/*` proxy to the real backend (e.g. `http://localhost:8080`). Unset: `/backend/*` answers 503. |
| `BACKEND_MANAGEMENT_URL` | `http://localhost:8081` | Actuator base used by `GET /api/backend-health` (`up`/`down`/`unconfigured`). |

## Architecture

### Two halves: a mock auth server and a client-side app

- **`server.ts`** is only the entry; the Express code lives in **`server/`** (`config`, `users`, `sessions`, `rateLimit`, `audit`, `http`, `backend`, `index`, `routes/auth.ts` with an `express.Router` mounted at `/api/auth`, and `routes/backend.ts`, the `/backend/*` proxy to the real backend plus `/api/backend-health`, mounted before `express.json` so bodies pass intact). It serves the SPA (Vite middleware in dev, `dist/` in prod) and implements a **mock auth API under `/api/auth/*`**, all in memory: login (email or CPF), session tokens, rate limiting (5 failures → 15 min lock), re-authentication tickets (5 min, single use), profile switch, sensitive-data update, forgot password, audit log and role permissions. Nothing is persisted.
- **Everything else is client-side.** Business data (clients, instruments, orders, stock, payments, stock movements) is seeded from `src/data/seedData.ts` and kept in `DataContext`, persisted to `localStorage` under `luthier_*` keys. "Offline / sync queue" is simulated (`toggleSyncStatus`); there is no real sync.

### Source layout

| Path | Role |
|---|---|
| `src/main.tsx`, `src/App.tsx` | Entry. `App` wraps `AuthProvider` → `AppProvider` → `AuthGuard` → `MainLayout`. Screens other than Home are `React.lazy`; global modals/sheets are lazy too and mounted on first open (`DeferredModal` + `useHasOpened`), then stay mounted so the `<dialog>` can return focus. `LazyBoundary` shows a retry message when a chunk fails to load. |
| `src/context/AuthContext.tsx` | Session, user, login/logout, re-auth, profile switch. Token in `localStorage` (remember me) or `sessionStorage`. |
| `src/context/AppContext.tsx` | `AppProvider` only: composes Toast → Camera → Ui → Data (split so a toast does not re-render the order lists). |
| `src/context/{Toast,Camera,Ui,Data}Context.tsx` | `useToast()` (+ `useToasts()` for the list), `useCamera()` (camera/barcode callbacks), `useUi()` (role, tab, open modals/sheets, recent searches, theme, simulated sync), `useData()` (domain state and actions: `createOrder`, `advanceOrderStatus`, `approveQuote`, `updateStockQuantity`, `recordPayment`…). |
| `src/context/data/` | Domain actions as hooks (`useOrderStatusActions`, `useOrderEditActions`, `useStockActions`, `useRegistryActions`) fed by a `DataStore`; keep each file < 400 lines. |
| `src/services/authApi.ts` | Calls `fetch` for the mock auth. Talks to `/api/auth/*`; every HTTP failure throws `AuthApiError` (`status`, `locked`, `remainingSeconds`). |
| `src/services/backendApi.ts` | `backendRequest<T>(path)` calls the real backend through the `/backend` proxy; non-2xx throws `BackendApiError` (RFC 9457 fields, `status` 0 = network). No screen uses it yet. These two are the only modules that call `fetch`. |
| `src/types/index.ts` | Domain types. Enum values are lowercase pt-BR (`violao_aco`, `em_execucao`, `aguardando_aprovacao`), the same values the backend uses. |
| `src/utils/permissions.ts` | `ROLE_PERMISSIONS` per role (tab access and domain actions). Read it in components with `usePermissions()`. |
| `src/domain/` | Pure business rules with tests: `orderRules` (transitions, quote, balance, parts deduction), `orderStatus` (labels, `countByStatus`, `isActiveOrder`), `totals`, `insights` (agenda, monthly summary). |
| `src/utils/` | Pure helpers with tests: `cpfValidator`, `identifier`, `phone`, `format` (BRL, dates), `dates`, `ids`, `storage` (safe `localStorage` JSON), `writeBuffer` (debounced writes), `listLimit`, `errors`, `whatsapp`, `image`; plus `haptics`, `celebrate` (lazy confetti) and `browserApis` (typed SpeechRecognition/AudioContext). |
| `src/hooks/` | `usePermissions`, `useConfirmedReset`, `useDebouncedValue`, `useHasOpened`, `useListLimit`, `useTopModalDialog`. |
| `src/config/workshop.ts` | Workshop phone and portal domain (no hard-coded values elsewhere). |
| `src/components/ui/` | Shared UI: `Button`, `IconButton`, `Modal` (native `<dialog>`), `Field` (`TextField`/`SelectField`/`TextAreaField`), `StatusBadge`, `ConfirmDialog`, `ShowMoreButton`. |
| `src/components/<feature>/` | One folder per feature: `home` (Hoje), `orders` (`detail/` tabs of the OS sheet, `wizard/` steps + `useNewOrderWizard`, memoized `OrderCard`), `clients`, `stock`, `more`, `workbench` (`BenchTimer`), `client-portal`, `auth`, and `common` (header, bottom tab bar, toasts, camera, barcode scanner, global search). |

### Conventions

- **No router.** Navigation is `activeTab` in `UiContext` (`hoje`, `os`, `clientes`, `estoque`, `mais`), switched by `BottomTabBar`. Modals and sheets are opened by setting context state (`setActiveOrderId`, `setIsNewOrderWizardOpen`, `openCamera(cb)`…); they are rendered once in `App.tsx`, not inside the screens that open them.
- **Roles:** `luthier`, `atendente`, `cliente`. The `cliente` role only sees `ClientPortalView`. Stock, financials, workbench and config are `luthier`-only.
- **Permissions:** in components use `usePermissions()` (do not compare `currentRole` for a domain rule). They exist twice: the client-side `ROLE_PERMISSIONS` (drives the UI) and the server's `/api/auth/permissions` + `/api/auth/validate-action`. Keep them in sync when changing a rule. Hiding something in the UI is not access control.
- **Sensitive actions require re-authentication** (`ReauthBottomSheet` → ticket → `/switch-profile` or `/sensitive-update`). Follow that flow for any new sensitive action.
- **State updates are immutable** (`setOrders(prev => prev.map(...))`). Keep it that way. Domain writes go through the `mutate*` helpers of `DataContext`, so actions in the same click see the updated value.
- **Local data:** business data is written to `localStorage` 500 ms after the last change (and on `pagehide` / hidden tab). **Logout clears it** (`clearBusinessData` in `AuthContext`); the data provider is remounted per user and never writes after logout.
- **Long lists** render 50 items at a time with `useListLimit` + `ShowMoreButton`.
- **Styling:** Tailwind v4 utility classes (`@tailwindcss/vite`, entry `src/index.css`), `lucide-react` icons, `canvas-confetti` for celebrations (through `celebrate()`). Light and dark themes through semantic tokens in `src/index.css` (`bg-surface`, `text-ink`, `border-line`…); the workbench is always dark. No `backdrop-blur` on overlays (only the tab bar).
- **Mobile ergonomics are requirements, not polish** (see `README.md`): touch targets ≥ 48 px (≥ 64 px in workbench mode), primary actions in the lower half of the screen (thumb zone), opening an OS in under 60 s in 3 steps.
- CPF is masked in output (`***.982.247-**`), as in the backend.
- Path alias `@/` points to the **repo root**, not `src/`. Existing code uses relative imports.

### Known debt

- No source file is above 400 lines except `src/data/seedData.ts` (demo data, exempt). Keep new files under 400.
- Photos are stored as data URLs in `localStorage` (IndexedDB was optional in the fix plan and was not done); many photos can fill the quota, which shows the "armazenamento cheio" toast.
- The login screen lock (after 5 failures) blocks the button for any account during the countdown, while the server lock is per identity.
- Manual checks still pending: axe/TalkBack/VoiceOver pass and a real camera on a phone.

## Backend integration status

The real backend (`srv-lutheria`) differs from the mock in `server/`. When integrating, expect to change:

- **Routes and auth:** the backend uses `/auth/**` with stateless JWT (15 min access token + refresh token), not `/api/auth/*` with opaque sessions and re-auth tickets. The JWT carries the tenant (`tid`): each workshop is a tenant.
- **Roles:** backend roles are `ADMIN`, `LUTHIER`, `ATENDENTE`, `ESTOQUISTA`. Customers have no login; they use the portal at `/portal/orders/{token}`.
- **Errors:** RFC 9457 `application/problem+json` (the mock returns `{ error }`). Records from another tenant come back as 404.
- **Data:** everything now in `localStorage`/`seedData` must move to API calls. Enum values already match.
- Contract and docs in the backend repo: `docs/openapi.json`, `docs/api.md` (state machine and endpoint/role matrix), `docs/security-review.md`.

## Claude Code setup (ECC)

`.claude/agents/` holds project-scoped agents from everything-claude-code (bare names, no `ecc:` prefix), and `.claude/rules/ecc/` holds its rules (`common`, `typescript`, `react`, `web`). Useful ones here: `react-reviewer` and `typescript-reviewer` after changing `.tsx`/`.ts`, `security-reviewer` for anything in `server/`, `AuthContext` or `authApi`, `a11y-architect` for UI work, `react-build-resolver` when `lint`/`build` fails, `planner` for features such as the backend integration.

The rules assume things this repo does not have yet (tests with 80% coverage, ESLint — oxlint covers the same hooks/a11y rules here). Where they conflict with the current state of the repo, this file describes reality; set up the missing tooling rather than pretending it exists.

Everything has to be in Brazilian Portuguese.
<!-- glivtech:start -->
## Squad glivtech (SDD)
Este projeto usa Spec-Driven Development com a squad glivtech.
- Contexto do projeto: `_glivtech/custom/project-context.md`
- Princípios: `_glivtech/core/constitution.md` (+ `_glivtech/custom/constitution.md`)
- Artefatos (PRD, arquitetura, stories): `_glivtech-output/`
- Não implemente sem story `ready` (exceto quick-fix). Comece por `/glivtech`.
<!-- glivtech:end -->
