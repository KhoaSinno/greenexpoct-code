<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Architecture & Phase Documentation Standards

### 1. Phase Documentation Structure (`docs/phase_imp/*.md`)
- **1 Phase = 1 Major Module:** Consolidate tightly coupled packages, runtimes, or operational concerns into one cohesive major-module phase document (`phase_1_*.md`, `phase_2_*.md`, `phase_3_*.md`, ...). Do not fragment a single module into many small files.
- **Fresher-Ready Implementation Depth:** Every phase document must be detailed enough that a junior/fresher developer can implement the entire module end-to-end without guesswork. Every phase doc MUST include:
  1. **Module Goal & Architecture Diagram** (Mermaid flowchart/sequence diagram + why decisions were made).
  2. **Exact Directory & File Map** (every file to create/edit and its single responsibility).
  3. **Data Models, TypeScript Interfaces & Validation Contracts** (exact Prisma models, Zod schemas, function signatures, and invariants).
  4. **Step-by-Step Implementation Flow** (numbered build sequence with concrete code patterns and configuration snippets).
  5. **Security Rules & Common Pitfalls** (exact failure modes to avoid, e.g., hardcoded secrets, Redis eviction policies, Zip-Slip, OOM spikes).
  6. **Local & Production Verification Checklist** (exact commands, expected HTTP/JSON responses, and acceptance criteria).
- **Language Rule:** Write all phase documentation (`docs/phase_imp/*.md`) and rule files (`AGENTS.md`) entirely in **English** (use Vietnamese only for exact quoted UI labels or exhibition domain terms in backticks/quotes).

### 2. Core Engineering Guardrails
- **Git Commit & Push Discipline:** NEVER auto-commit or auto-push work-in-progress code while a module, phase, or bug fix is incomplete or unverified. Only commit and push once the entire module/fix is finished, passes `typecheck`/`build` verification, and is ready for review (or explicitly requested by the user).
- Keep **Prisma pinned to v6 (`6.19.3`)**; do not upgrade to Prisma 7/8 without an explicit migration plan.
- Never introduce hardcoded `JWT_SECRET` or plaintext password fallbacks in `NODE_ENV=production`.
- Store relative `storageKey` paths in PostgreSQL and resolve public CDN URLs dynamically via `MEDIA_CDN_BASE_URL`.
- Never process heavy 3D conversions or 360° ZIP extractions inside web HTTP handlers; always offload via R2 presigned `PUT` + BullMQ `apps/media-worker`.
