# Red Cedar Prototype — Charter

- **Status:** Active
- **Created:** 2026-05-26
- **Owner:** Toumi (Myte, PM-role)
- **Audience:** Ahmed (Myte CEO), Red Cedar stakeholders, Myte delivery team

## Purpose

Throwaway, fully interactive frontend prototype to **visualize** the screens for Slices 1–15 of `product-planning/prds/Initial-Product-Slices-PRD-v0.1.md`. Goal: let Ahmed and the team see and react to the UX before any real code is written.

This is **not** the production frontend. It will be deleted or rewritten when the real build begins.

## Non-goals

- Is not the real frontend codebase.
- Is not a "living backend spec" — mocks here are visualization fixtures, not API contracts the backend must honor.
- No real auth, no real DB, no real integrations (no Microsoft Graph, no S3, no email).
- No production-grade tests, accessibility audits, or performance work.

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind + shadcn/ui (no other component libs)
- TanStack Query against an in-memory mock layer
- Dev-only role switcher (Cmd+K) for impersonation
- No database. All data is seeded fixtures held in module-scope arrays.

## SOP mode: **Lite** (per DEV-SOP-001)

We follow DEV-SOP-001 (`DEV-SOP-frontend-first-prototyping.md`) selectively. Lite mode keeps:

- Types-first discipline (`lib/api/types.ts` before components)
- Mock layer (`lib/api/mock/`) with seeded fixtures
- TanStack Query hooks (`lib/hooks/`)
- Role predicates + RouteGuard + Cmd+K dev switcher
- shadcn-only, no hex codes (brand tokens in tailwind config)
- One slice = one route under `app/(app)/slice-N-{name}/`

Lite mode **drops** (vs. the SOP):

- `[ASSUMPTION: MOCK-XXX]` tagging discipline
- `PolicyRules` extraction for configurable values
- Audit event emission from mock handlers
- Full `ApiClient` interface as a backend contract
- Notification emitters
- Handoff checklist for backend swap

If/when we decide to graduate the prototype into the real build, we revisit and upgrade to Strict mode per slice.

## SRS substitution

DEV-SOP-001 §3 requires an approved SRS as a hard input. We do not have one and will not run the `srs` agent (that agent is for reverse-engineering existing codebases). For this prototype, the **SRS-equivalent inputs** are:

1. `product-planning/prds/Initial-Product-Slices-PRD-v0.1.md` — canonical scope, 16 slices, doctrine
2. `product-planning/prds/SUMMARY.md` — distilled view
3. `product-planning/prds/Functional-Workflow-v0.1.md` — flows and diagrams
4. Per-slice PRDs under `product-planning/prds/per-slice/Slice-N-{name}.md` (generated as we go)

Per-slice PRDs are the authoritative spec for each implementation pass.

## Folder layout

```
Red Cedar/
├── product-planning/          # docs, PRDs, plans, decisions (untouched by prototype code)
│   ├── prds/
│   │   └── per-slice/         # one PRD per slice, generated via product-strategy
│   ├── plans/                 # one plan per slice, generated via implementation-planner
│   └── decision-log.md
└── prototype/                 # this folder — the Next.js app
    ├── PROTOTYPE-CHARTER.md   # this file
    ├── CHANGELOG.md           # per-slice change log
    └── (Next.js app scaffolded on Slice 0 execution)
```

Treat `prototype/CHANGELOG.md` as the "frontend changelog" referenced in CLAUDE.md §Artifact Update Rules.

## Slice 0 — collapsed

The PRD's Slice 0 ("tech stack + architecture decision") is a real-build concern. For a throwaway visual prototype with mocked data, Mongo-vs-Postgres is moot — there is no DB. Slice 0 here collapses to the stack already chosen above. The real stack decision remains **open** for the production build and stays in PRD v0.1 §21 as a team-decision item.

## Workflow per slice

Per CLAUDE.md §Default Workflow, adapted for Lite mode:

1. **Brainstorm** via `product-strategy` — talk through screens, edge cases, roles
2. **PRD** via `product-strategy` — saved to `product-planning/prds/per-slice/Slice-N-{name}.md` with acceptance criteria
3. **Plan** via `implementation-planner` — saved to `product-planning/plans/Slice-N-{name}-plan.md`
4. **Build** via `implementor` — Next.js code under `prototype/`, updates `prototype/CHANGELOG.md` and `product-planning/product-specs.md`
5. **QA handoff** via `feature-qa` — test steps via Cmd+K role impersonation
6. Loop to next slice

## Open at charter time

- Brand tokens / visual design: not yet defined. Slice 1 will use a neutral shadcn default; revisit when Ahmed shares branding direction.
- Slice ordering: follows PRD v0.1's 1–15 order. We may reorder if a brainstorm surfaces a stronger sequence; any change is logged in `decision-log.md`.
