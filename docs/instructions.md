# instructions.md — MineID

Standing rules. Check these on every task, not just the first one.

## Coding standards

- Backend (NestJS): one module per domain, no cross-module reaching into another module's internals. If `BatchesModule` needs something from `IdentityModule`, it goes through that module's exported service, not a direct repository import.
- Errors are handled explicitly, not swallowed. A `try/catch` that logs and continues past a Fabric write failure is a bug, not error handling — a failed chain write means the batch record is in an inconsistent state and needs to surface, not disappear.
- Kotlin (mobile): no business logic in Activity/Fragment classes. Sync logic, queue management, and validation live in dedicated classes that can be tested without spinning up the Android framework.
- Comments explain why, not what. `// retry because Fabric occasionally times out on first write after network resume` is useful. `// increment counter` is not.

## Security baseline

Reference OWASP Top Ten explicitly for anything touching the API surface — this app handles government-relevant compliance data and miner PII, not a toy dataset.

- All miner PII (license numbers, identity documents) encrypted at rest, per the non-negotiable in ARCHITECTURE.md. This includes local dev databases, not just production.
- This project falls under Nigeria's Data Protection Regulation (NDPR). Any new field that touches personal data — name, license number, GPS tied to an individual — gets flagged for a data-handling review before it ships, not after.
- No chain credentials, database passwords, or API keys in committed code, at any point, including "temporary" debugging.
- Every API endpoint that mutates state (register, approve, reject, flag, issue certificate) requires an authenticated, role-checked request. There is no internal-only endpoint that skips this because "it's just for the dashboard."

## Standing process rules

- Update `PLAN.md` after completing any task — check the item off, log a decision if a tradeoff got made mid-task. This isn't optional busywork; it's the only reason a three-days-later session can pick up with full context.
- Ask before installing a new dependency. This applies to both `backend/` and `mobile/` — a new Gradle dependency is exactly as much a decision as a new npm package.
- If a task is ambiguous, stop and ask rather than guessing. "Should a rejected batch be able to re-enter the queue, or is rejection final?" is a five-second question that saves an afternoon of rework if guessed wrong.
- If a fix works around a bug rather than resolving it — a special case, a swallowed exception, a conditional that avoids the broken path — say so explicitly in the PR description. Don't let it read as a real fix.

## Project-specific notes

- The "AI-powered monitoring" in the source spec is rule-based for the pilot, not machine learning. Don't quietly implement a model because the term "AI" appears in a task description — check PLAN.md's Known Issues section first.
- Offline-first is a real constraint, not an edge case. Every mobile feature gets tested with airplane mode on before it's considered done.
