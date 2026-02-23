FROM node:20-slim AS base
RUN apt-get update -y && apt-get install -y openssl procps
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Install all deps for build
FROM base AS build
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# Production image
FROM node:20-slim AS production
RUN apt-get update -y && apt-get install -y openssl procps wget && rm -rf /var/lib/apt/lists/*
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

# Only copy what's needed
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY package*.json ./

EXPOSE 4000

# Run migrations then start
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
