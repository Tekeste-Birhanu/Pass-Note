# PassNote

PassNote is a temporary text-sharing app. Create a room, share its code, and edit the same text from another device in real time. No account is needed, and rooms expire.

## MVP features

- Create a temporary room and get a unique code.
- Join a room using its code.
- Share and edit text live across connected devices.
- Expire rooms and delete their stored text.

## Tech stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, TypeScript, Express, Socket.IO
- **Database:** PostgreSQL with Prisma
- **Package manager:** npm
- **Local services:** Docker Compose

## Project layout

- `client/` contains the React and Vite frontend.
- `server/` contains the Express and Socket.IO backend, Prisma schema, and migrations.
- `compose.yaml` runs the client, server, and PostgreSQL database together.

## Requirements

- Docker Desktop with Docker Compose for the full app.
- Node.js 24 and npm 11 if running the frontend or backend directly on your machine.

This is a learning project focused on Docker and real-time updates with Socket.IO. See [PRD.md](PRD.md) for product requirements and [ARCHITECTURE.md](ARCHITECTURE.md) for the planned architecture.

## Status

Initial project scaffold. The room-sharing interface and live room behavior are the next implementation steps.

## Run locally with Docker

1. Copy `.env.example` to `.env`.
2. Run `docker compose up --build` from the project root.
3. Open [http://localhost:5173](http://localhost:5173).

The frontend is at port 5173, the API and Socket.IO server at port 3001, and PostgreSQL at port 5432. Docker Compose applies the initial database migration when the backend starts.

## Common commands

- `npm install` — install dependencies.
- `npm run dev:client` - run the frontend outside Docker.
- `npm run dev:server` — run the backend outside Docker.
- `npm run build` — build both apps.
- `npm run typecheck` — type-check both apps.
- `docker compose up --build` — start the full app and database.
- `docker compose down` — stop the services; the PostgreSQL volume is kept.

Vitest is installed for the test suite; tests will be added as features are implemented.
