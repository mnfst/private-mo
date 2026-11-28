# app

The Private Mo chat app.

- `web/`: Vue 3, Vite, TypeScript, Pinia, Vue Router and Tailwind. Its UI follows the design system in `mobile/DESIGN_SYSTEM.md`.
- `mobile/`: Expo app holding the reference design system, demo screens and `/storybook`.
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

The image serves the built web app and the `/api` routes on port 3001. On Qovery, set `DATABASE_URL`, `MANIFEST_BASE_URL`, `MANIFEST_API_KEY` and `MANIFEST_MODEL` as environment variables and attach a Qovery PostgreSQL database.

## Deployment

The app runs on Qovery, in the `team-Manifest` project:

- `production` and `preprod` build this folder from `main` and redeploy on every push to `main`.
- Each pull request into `main` gets its own preview environment, copied from `preprod` with an empty database. Qovery deletes it when the pull request is merged or closed.

## Rules

- No streaming: one request to `/api/chat/completions`, one JSON reply carrying the answer and the mode.
- Private mode travels as one header, `x-manifest-metadata-private: true`, in both directions and on both hops:
  - The browser sends it to the server while the session is private, and the server passes it on to Manifest, which then skips detection and uses the private model.
  - When Manifest routes a turn to the private model, it returns the header (and `metadata.private` in the body). The server returns the same header to the browser, which switches to private mode.
- Private turns are never written to the database. The browser keeps them in `sessionStorage`.
