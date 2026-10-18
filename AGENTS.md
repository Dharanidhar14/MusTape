# MusTape — Engineering Guidelines (Superpowers-Enabled)

This project enforces the **obra/superpowers** engineering methodology.

## 1. Golden Rule
Before taking any action, exploring files, answering architectural questions, or writing code, identify and invoke the relevant Superpowers skills:
- **`brainstorming`**: Invoke when exploring new features, account/collection flows, or design decisions before writing plans or code.
- **`writing-plans`**: Invoke when organizing multi-step implementation tasks. Detail file paths, test cases, and rollback steps.
- **`executing-plans`**: Follow execution checkpoints and keep the `task.md` artifact updated after every step.
- **`test-driven-development`**: For all backend logic (services, authentication, API routes), write and run a failing test BEFORE implementing or changing code.
- **`systematic-debugging`**: When diagnosing bugs or unexpected behavior (e.g., build errors, CORS, database connectivity), perform the 4-phase investigation (root cause analysis) before editing code.
- **`verification-before-completion`**: Always run regression tests (`node scripts/test-regression.js`) and frontend builds (`npm run build`) before declaring any phase complete.

## 2. MusTape Project Standards
- **Production Isolation**: Never touch production databases or credentials directly. Always test on Staging first.
- **Zero Data Loss**: Database changes must be non-destructive, backwards-compatible with legacy tapes, and wrapped in PostgreSQL transactions.
- **Deterministic Verification**: Verify state using automated test scripts or direct database queries rather than guessing.
