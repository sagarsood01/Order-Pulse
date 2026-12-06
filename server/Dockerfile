# Multi-stage production Dockerfile for Express OMS API
# Stage 1: Build & Prisma Client Generation
FROM node:20-alpine AS builder

WORKDIR /app

# Install system dependencies
RUN apk add --no-cache openssl

# Copy dependency manifests
COPY package*.json ./
COPY prisma ./prisma/

# Install all dependencies (including devDependencies for build)
RUN npm ci

# Generate Prisma Client & compile TypeScript
RUN npx prisma generate
COPY tsconfig.json ./
COPY src ./src/
RUN npm run build

# Prune dev dependencies for lean production image
RUN npm prune --production

# -------------------------------------------------------------
# Stage 2: Production Runtime
# -------------------------------------------------------------
FROM node:20-alpine AS runner

WORKDIR /app

# Install runtime dependencies for Prisma & healthcheck
RUN apk add --no-cache openssl curl

ENV NODE_ENV=production
ENV PORT=5001

# Copy built artifacts and production dependencies
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# Use unprivileged user for security
USER node

EXPOSE 5001

# Container healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:5001/api/health || exit 1

CMD ["node", "dist/server.js"]
