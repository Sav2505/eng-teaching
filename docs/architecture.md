# Architecture Decisions

## Current Foundation

- The workspace retains React, TypeScript, Vite, Redux Toolkit, Express, and pnpm. The frontend is a data-backed learner app; it does not bundle sample vocabulary.
- PostgreSQL is the source of truth for shared learning content and user-specific progress. Prisma owns the database schema and migrations.
- `Shared` contains transport/content interfaces only. Database models and business rules remain in the backend.
- Chapter import uses `data/content-authoring/chapter-schema.json` as the canonical workbook and payload contract. Workbook instructions, headers, and dropdown validation are generated from its Excel metadata.
- Authentication is invite-only. Admin authorization is enforced in backend middleware; hiding admin UI is not a security boundary.
- Browser authentication uses an HTTP-only cookie; credentials and bearer tokens are not stored in localStorage.
- Hebrew UI is RTL; English content is LTR. No UI library is installed, so the existing React/CSS stack remains in use until a real screen needs additional components.

## Local Development

1. Copy `Backend/.env.example` to `Backend/.env`; set the local database URL and bootstrap Admin credentials when creating the first Admin.
2. Start PostgreSQL with `docker compose up -d postgres`.
3. Generate the client, apply the schema, and seed the built-in levels:

	```powershell
	pnpm --filter Backend db:generate
	pnpm --filter Backend db:migrate
	pnpm --filter Backend db:seed
	```

4. Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, and `BOOTSTRAP_ADMIN_PASSWORD` in `Backend/.env`, then create the first Admin:

	```powershell
	pnpm --filter Backend admin:bootstrap
	```

5. Start the Backend and Frontend in separate terminals:

	```powershell
	pnpm --filter Backend start
	pnpm --filter ./Frontend dev
	```

	Vite uses port 5173 by default and selects the next free port if it is occupied.

The local Compose credentials are for development only. Production secrets and database credentials must be supplied through the deployment environment.

## Content Import Contract

`chapter-schema.json` describes the normalized chapter payload and `x-excel` describes workbook sheets, row positions, headers, and allowed cell values. The Admin import API parses the workbook according to this metadata, validates the normalized payload with JSON Schema, and reports errors by sheet and row. It checks word counts, targets, missing words, duplicate senses, active levels, and existing vocabulary. Preview and publish compare a workbook fingerprint; warnings and replacement of an existing chapter require explicit Admin confirmation. Chapter, word-sense, sentence, phrase, and relationship writes run in one serializable transaction. Chapter identity is the normalized level code plus chapter number; repeated imports of unchanged content are idempotent.

## API Surface

- Auth: `POST /api/auth/login`, `POST /api/auth/accept-invitation`, `POST /api/auth/logout`, `GET /api/auth/me`.
- Admin: invitations, dynamic levels, chapter enable/disable, chapter listing, Excel template download, import preview, and transactional publish.
- Learning: overview, session start/resume/complete, answer submission, and per-user checkpoint persistence.
- Content/progress: published chapters and details, vocabulary search/due/status updates, chapter progress, and progress overview.
- Games: catalog, game-session start/resume/answer/complete. Game answers are checked server-side and update the same word-progress engine as flashcards.

Learning content is empty until a real chapter workbook is previewed and published. The application intentionally shows an unavailable state if the API cannot connect; it does not substitute a demo dataset.
