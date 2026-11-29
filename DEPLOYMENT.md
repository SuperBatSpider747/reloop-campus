# Deploying ReLoop Campus

ReLoop Campus is configured for **zero-friction single-service deployment** (Render, Railway, Fly.io, or any Node 20+ host) — in production, the Express server automatically serves both the `/api/*` backend AND the compiled React SPA (`client/dist`).

## 1. Create a Free MongoDB Atlas Database
1. Sign in to https://www.mongodb.com/cloud/atlas and create a free **M0** cluster.
2. Create a database user & password, and allow network access (`0.0.0.0/0`).
3. Copy your `mongodb+srv://...` connection string (include `/reloop_campus` before `?`).

## 2. One-Click Deploy on Render (Recommended)
1. Push `reloop-campus` to a GitHub repository.
2. On https://render.com, click **New → Blueprint** and select your repo (`render.yaml` is already configured!).
3. Paste your `MONGO_URI` and set `CLIENT_URL` to your deployed Render URL (e.g., `https://reloop-campus.onrender.com`). `JWT_SECRET` and `LEDGER_SECRET` auto-generate securely.
4. Click **Apply** — Render installs both packages, builds `client/dist`, and boots `server/src/server.js`.
5. Once live, seed demo data once from the Render Shell (or locally with your Atlas `MONGO_URI`):
   ```bash
   npm run seed
   ```

## 3. Demo Accounts (Password: `Password123!`)
- **Student:** `student@campus.edu`
- **Branch Incharge:** `incharge@campus.edu`
- **Campus Admin:** `admin@campus.edu`
