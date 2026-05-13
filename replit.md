# GovCap

AI-powered government capital-projects funding, tendering & oversight platform that manages the full project lifecycle from intake through closure.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/govcap run dev` — run the frontend (port 23686)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed` — seed capital projects, bids, reviews, etc.
- `pnpm --filter @workspace/scripts run seed:users` — seed users, master data, app settings (idempotent)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — for token HMAC signing

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite, wouter, shadcn/ui, Recharts, TanStack Query, react-hook-form

## Where things live

- `lib/db/src/schema/index.ts` — all 13 DB tables (projects, approvals, tenders, bids, reviews, reports, closures, audit-logs, knowledge-base, users, master-data, app-settings, project-documents)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for API contract)
- `lib/api-zod/` — generated Zod schemas (from codegen)
- `lib/api-client-react/` — generated TanStack Query hooks (from codegen)
- `artifacts/api-server/src/routes/` — 12 Express route files + index (incl. auth, master-data, settings)
- `artifacts/govcap/src/pages/` — 13 frontend pages (incl. Login, MasterData, Settings)
- `artifacts/govcap/src/components/` — shared components (Layout, StatusBadge, AiDraftPanel)
- `artifacts/govcap/src/contexts/` — AuthContext, CurrencyContext, SettingsContext
- `scripts/src/seed.ts` — seed capital projects data
- `scripts/src/seed-users.ts` — seed users, master data, default app settings

## Architecture decisions

- PostgreSQL `numeric` columns return strings from Drizzle; all route handlers coerce them to numbers before Zod parsing
- Express 5 pattern: `/{*splat}` for catch-all, handlers typed `Promise<void>`, never `return res.json()`
- Drizzle `.set()` calls on updates use `as any` workaround for TS type constraint
- AI draft content is generated server-side at creation time and stored in the DB; no LLM calls in the request path
- Zod schemas from `@workspace/api-zod` and hooks from `@workspace/api-client-react` — generated, never hand-written

## Product

GovCap covers 7 lifecycle stages (Intake → Approval → Tendering → Evaluation → Oversight → Closure) with 8 functional modules:

1. **Portfolio Dashboard** — KPI cards, pipeline chart by lifecycle stage, funding-source breakdown, recent activity feed
2. **Projects** — searchable/filterable list, project onboarding form, lifecycle stage navigator
3. **Project Detail** — AI summary panel, completion progress, module navigation cards
4. **Approvals** — multi-departmental appraisal flows with AI draft notes
5. **Tenders** — procurement creation with AI-drafted ITB/BoQ/eval criteria packs
6. **Bid Evaluation** — bid register with anomaly detection and collusion screening flags
7. **Oversight Reviews** — quarterly/mid-term/supervision reviews with AI-drafted reports
8. **Financing Agency Reports** — ISR/aide-mémoire/PCN report generation
9. **Closure** — PCR generation and project archival
10. **Audit Trail & Knowledge Base** — immutable audit log with AI attribution, searchable KB
11. **Project Documents** — attach DPRs, feasibility studies, and reference files during project creation or from the project detail page; every uploaded document is auto-indexed into the Knowledge Base for AI-powered search

## Gotchas

- Always run `pnpm --filter @workspace/api-spec run codegen` after editing `openapi.yaml` before using generated hooks/schemas
- Run `pnpm --filter @workspace/db run push` after editing the DB schema
- The seed script inserts cumulative rows each run — clear tables first if re-seeding cleanly
- Proxy routes through `localhost:80` for curl; never call service ports (8080, 23686) directly

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
