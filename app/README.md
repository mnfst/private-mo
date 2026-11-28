# app

The Private Mo chat app.

- `web/`: Vue 3, Vite, TypeScript, Pinia, Vue Router and Tailwind.
- `server/`: NestJS, TypeORM, PostgreSQL and the `openai` SDK pointed at the Manifest gateway.

## Run locally

```
cp .env.example .env        # then set MANIFEST_BASE_URL and MANIFEST_API_KEY
docker compose up -d db     # Postgres on localhost:5433
pnpm install
pnpm dev                    # web on :5173 (proxies /api), server on :3001
```

## Run as one image

```
docker compose --profile full up --build
```

The image serves the built web app and the `/api` routes on port 3001. On Qovery, set `DATABASE_URL`, `MANIFEST_BASE_URL`, `MANIFEST_API_KEY`, `MANIFEST_MODEL` and `MANIFEST_MODE_HEADER` as environment variables and attach a Qovery PostgreSQL database.

## Deployment

The app runs on Qovery, in the `team-Manifest` project:

- `production` and `preprod` build this folder from `main` and redeploy on every push to `main`.
- Each pull request into `main` gets its own preview environment, copied from `preprod` with an empty database. Qovery deletes it when the pull request is merged or closed.

## Rules

- No streaming: one request to `/api/chat/completions`, one JSON reply carrying the answer and the mode.
- Private turns are never written to the database. The browser keeps them in `sessionStorage`.
