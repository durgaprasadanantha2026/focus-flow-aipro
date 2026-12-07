FROM node:22-bookworm-slim

WORKDIR /app

# Dependencies first so source edits don't re-run the install layer.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

EXPOSE 5173

# `npm run dev` = vite --host 0.0.0.0, serving the app and its Worker (/api/*).
CMD ["npm", "run", "dev"]
