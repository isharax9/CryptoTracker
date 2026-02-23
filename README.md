# CryptoTracker — Real-Time BTC / ETH / SOL Tracker

A production-grade, containerized crypto price tracker with live WebSocket streaming, 1-month historical data, Basic Auth, and Kubernetes-ready structure.

## Features

- **Live prices** — Binance WebSocket stream (BTC, ETH, SOL)
- **5-second delta** — real-time price change indicator with green/red flash
- **30-day history** — persisted to PostgreSQL, displayed with Chart.js
- **Basic Auth** — bcrypt-hashed passwords, no plaintext
- **Security** — helmet, rate limiting, CORS, origin validation, zod input validation
- **Auto-reconnect** — WebSocket client reconnects automatically on disconnect
- **Dockerized** — docker-compose for local dev, multi-stage Dockerfiles for production
- **K8s-ready** — full manifest set in `k8s/`

## Project Structure

```
crypto-tracker/
├── api/                    # Node.js + Express + Prisma backend
│   ├── src/
│   │   ├── server.ts
│   │   ├── app.ts
│   │   ├── auth.ts
│   │   ├── websocket.ts
│   │   ├── priceService.ts
│   │   ├── cron.ts
│   │   ├── seed.ts
│   │   └── routes/
│   │       ├── auth.ts
│   │       └── history.ts
│   ├── prisma/
│   │   └── schema.prisma
│   ├── Dockerfile
│   └── package.json
├── frontend/               # Next.js 14 App Router frontend
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx        (login)
│   │   ├── register/page.tsx
│   │   └── dashboard/page.tsx
│   ├── components/
│   │   └── PriceCard.tsx
│   ├── Dockerfile
│   └── package.json
├── k8s/                    # Kubernetes manifests
│   ├── api-deployment.yaml
│   ├── frontend-deployment.yaml
│   ├── postgres-statefulset.yaml
│   ├── ingress.yaml
│   └── secrets.yaml
└── docker-compose.yml
```

## Quick Start (Local Dev with Docker)

```bash
# Clone and enter directory
git clone <your-repo>
cd crypto-tracker

# Start everything
docker compose up --build

# App runs at:
# Frontend: http://localhost:3000
# API:      http://localhost:4000
# API docs: http://localhost:4000/health
```

## Local Dev (Without Docker)

### Prerequisites
- Node.js 20+
- PostgreSQL 15+

### API

```bash
cd api
cp .env.example .env         # Fill in DATABASE_URL
npm install
npm run db:migrate           # Apply migrations
npm run db:seed              # Create default admin user (admin / changeme123)
npm run dev                  # Start dev server on :4000
```

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev                  # Start Next.js on :3000
```

## API Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | None | Health check |
| GET | `/api/auth/me` | Basic | Verify credentials |
| POST | `/api/auth/register` | None | Register user |
| GET | `/api/history?symbol=BTC&range=24h` | Basic | Price history |
| WS | `/ws` | None | Live price stream |

### History Ranges
- `24h` — last 24 hours
- `7d` — last 7 days
- `30d` — last 30 days

### WebSocket Message Format
```json
{
  "event": "price_update",
  "data": [
    { "symbol": "BTC", "price": 51000.12, "change5s": 12.22, "timestamp": 1700000000 }
  ]
}
```

## Deployment

### Docker Compose (Coolify)
1. Push repo to GitHub
2. Connect in Coolify → Select Docker Compose
3. Set environment variables
4. Enable HTTPS
5. Health check: `/health` (API), `/` (frontend)

### Kubernetes
```bash
# Fill in secrets first
vim k8s/secrets.yaml

# Apply manifests
kubectl apply -f k8s/secrets.yaml
kubectl apply -f k8s/postgres-statefulset.yaml
kubectl apply -f k8s/api-deployment.yaml
kubectl apply -f k8s/frontend-deployment.yaml
kubectl apply -f k8s/ingress.yaml
```

## Security Checklist

- [x] HTTPS in production
- [x] bcrypt password hashing (cost 12)
- [x] Rate limiting (global 200/15min, auth 20/15min)
- [x] CORS with strict origin allowlist
- [x] Helmet security headers
- [x] WebSocket origin validation
- [x] Input validation with zod
- [x] Prisma ORM (no raw SQL)
- [x] Environment variables only (no secrets in repo)
- [x] DB indexed on `(symbol, timestamp)`

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express, TypeScript |
| WebSocket | `ws` library |
| ORM | Prisma + PostgreSQL |
| Auth | HTTP Basic Auth + bcrypt |
| Frontend | Next.js 14 (App Router) |
| Charts | Chart.js + react-chartjs-2 |
| Styles | Tailwind CSS |
| Infra | Docker, docker-compose, Kubernetes |
| Price Source | Binance WebSocket Stream |
