FROM node:24-alpine AS base
WORKDIR /app
COPY package.json package-lock.json* ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
RUN npm ci

FROM base AS development
COPY server ./server
WORKDIR /app/server
EXPOSE 3000
CMD ["sh", "-c", "npm run db:generate && npm run db:deploy && npm run dev"]

FROM base AS build
COPY server ./server
RUN npm run build --workspace=@passnote/server

FROM node:24-alpine AS production
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/package-lock.json ./package-lock.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/prisma ./server/prisma
WORKDIR /app/server
EXPOSE 3000
CMD ["npm", "start"]
