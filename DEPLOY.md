# Free hosting (Render)

This app needs a long‑lived WebSocket connection, so Vercel/Netlify won't work — they're serverless. The cheapest option that still supports persistent WebSockets and has a real free tier is **Render's free web service**.

## Constraints of the free tier

- 512 MB RAM, 0.1 CPU — plenty for a hobby Sudoku room
- Sleeps after 15 min of no traffic → first request after sleep takes ~30 s to wake
- 750 free instance‑hours/month (one always‑on free service fits comfortably)
- HTTPS included
- WebSockets supported on free tier ✓

If you don't want any cold start at all, alternatives are:
- **Cloudflare Tunnel** + your own Mac/Pi (free, no cold start, but the machine must be on)
- **fly.io** — no free tier anymore as of 2024, but $5 credit/month effectively covers a tiny app
- **Glitch** — free, sleeps after 5 min, even smaller container

## One‑time setup

1. Push this repo to GitHub.
2. Add a `Dockerfile` at the repo root (see below).
3. Sign up at https://render.com (free, GitHub login).
4. Dashboard → **New +** → **Web Service** → connect the GitHub repo.
5. Configure:
   - **Environment**: Docker
   - **Region**: closest to you
   - **Branch**: main
   - **Instance Type**: Free
   - **Health Check Path**: `/`
6. Click **Create Web Service**. First build takes ~5 min.

## Dockerfile

Drop this in the repo root:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000
CMD ["npx", "tsx", "server.ts"]
```

`server.ts` already reads `process.env.PORT`, so Render's port assignment works out of the box.

## After deploy

Render gives you a URL like `https://sudoku-race-xxxx.onrender.com`. Share it. First visit after a sleep is slow; the lobby experience after that is normal real‑time.

## Cost summary

- **$0/mo** as long as you stay on the free tier.
- If you ever want to remove cold starts: upgrade to the $7/mo Starter plan.
