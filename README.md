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

This is a learning project focused on Docker and real-time updates with Socket.IO. See [PRD.md](PRD.md) for product requirements, [ARCHITECTURE.md](ARCHITECTURE.md) for the planned architecture, [DOCKER_LEARNING.md](DOCKER_LEARNING.md) for Docker concepts, and [SOCKETIO_LEARNING.md](SOCKETIO_LEARNING.md) for the real-time event flow.

## Status

The MVP room-sharing flow is implemented: rooms persist in PostgreSQL, and Socket.IO syncs text between connected devices.

## Run locally with Docker

1. If `.env` does not already exist, copy `.env.example` to `.env` so you keep any local settings you have already configured.
2. Run `docker compose up --build` from the project root.
3. Open [http://localhost:5173](http://localhost:5173).

The frontend uses port 5173 by default; the API and Socket.IO server use port 3001, and PostgreSQL uses port 5432. Local `.env` settings can change these ports. `CLIENT_ORIGINS` lists the exact frontend origins allowed to call the server; separate multiple origins with commas. Docker Compose applies database migrations when the backend starts. To join from another device on the same Wi-Fi, open the frontend using this computer's local network IP address and share the room code, and add that origin to `CLIENT_ORIGINS`.

## Common commands

- `npm install` — install dependencies.
- `npm run dev:client` - run the frontend outside Docker.
- `npm run dev:server` — run the backend outside Docker.
- `npm run build` — build both apps.
- `npm run typecheck` — type-check both apps.
- `docker compose up --build` — start the full app and database.
- `docker compose down` — stop the services; the PostgreSQL volume is kept.

Rooms expire after 24 hours. The backend checks expiration when a device joins or edits; a background cleanup removes expired rooms and notifies connected devices.

Vitest is installed for the test suite; tests will be added as features are implemented.
