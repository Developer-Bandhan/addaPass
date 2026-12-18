# AddaPass

QR loyalty card web app for small food shops in India. Next.js frontend, Express backend, PostgreSQL with Sequelize.

Before any work, read:
- `docs/PLAN.md` – build steps, current status, log
- `docs/SPEC.md` – full requirements, including the changes to the original brief

Working rules:
- Build one step at a time, only when the user asks for that step. Do not start the next one.
- Run the step's "Check" list before calling it done, then update the status table and log in `docs/PLAN.md`.
- If the user changes a requirement, update `docs/SPEC.md` in the same turn.
- App UI text is English only. The user chats in Bengali written in English letters; reply the same way.
- No Firebase. Login is mobile number + OTP, with a static 4-digit OTP for now.
- Backend code is modular: one folder per feature in `backend/src/modules/`. Follow "Backend module rules" in `docs/PLAN.md`.
