# Global Stories Publisher

Simple news website that fetches top global stories and lets an admin publish selected stories.

## Local run

1. Install packages:
   - `npm install`
2. Configure environment:
   - copy `.env.example` to `.env`
   - set `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`
3. Start:
   - `npm start`
4. Open:
   - `http://localhost:3000`

## Deploy on Render

1. Push this project to GitHub.
2. In Render, create a new Web Service from your repo.
3. Render will read `render.yaml` automatically.
4. In Render dashboard, set secret env vars:
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`
5. Deploy and open your live URL.

## Deploy on Railway

1. Create a new project from this repo.
2. Set environment variables:
   - `NODE_ENV=production`
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD`
   - `SESSION_SECRET`
3. Railway uses `Procfile`/`npm start`.
4. Deploy and open your live URL.

## Health check

- Endpoint: `/healthz`
