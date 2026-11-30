FROM node:24-alpine AS base
WORKDIR /app
COPY package.json package-lock.json* ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json
RUN npm ci

FROM base AS development
COPY client ./client
WORKDIR /app/client
EXPOSE 5173
CMD ["npm", "run", "dev"]

FROM base AS build
COPY client ./client
RUN npm run build --workspace=@passnote/client

FROM nginx:alpine AS production
COPY --from=build /app/client/dist /usr/share/nginx/html
EXPOSE 80
