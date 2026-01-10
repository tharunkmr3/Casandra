FROM oven/bun:1 AS base
WORKDIR /app

# Install dependencies
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install

# Copy source code
COPY . .

# Build TypeScript
RUN bun run build || true

# Expose port
EXPOSE 3001

# Start the server
CMD ["bun", "src/index.ts"]
