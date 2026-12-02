# Architecture

## 1. Overview

- **Application:** PassNote, a temporary text-sharing web app.
- **Architecture style:** One repository with a React web client, an Express server, and a PostgreSQL database, run as separate Docker Compose services.
- **Deployment target:** Local development with Docker Compose. Hosting is undecided.
- **Key constraints:** Keep the MVP small and use it to practice Docker and Socket.IO.

## 2. Technology stack

| Area | Choice | Notes |
| --- | --- | --- |
| Language | TypeScript | Used for frontend and backend. |
| Frontend | React, Vite, Tailwind CSS | Runs as its own Compose service. |
| Backend | Node.js, Express, Socket.IO | Provides HTTP endpoints and live room updates. |
| Database / storage | PostgreSQL, Prisma | Prisma manages database access and schema migrations. |
| Authentication | None for the MVP | A room code grants access to that temporary room. |
| Package manager | npm |  |
| Hosting / deployment | Undecided | Local Docker Compose is the initial target. |
| Testing | Vitest | Use for frontend and backend tests. |

```text
+----------------------+   HTTP + Socket.IO   +----------------------+   Prisma / SQL   +----------------------+
| React + Vite client  | <------------------> | Express + Socket.IO  | <-------------> | PostgreSQL           |
| Tailwind CSS         |                      | TypeScript           |                 | persistent volume    |
+----------------------+                      +----------------------+                 +----------------------+
        frontend service                            backend service                         database service
```

## 3. System boundaries

The browser is untrusted. The backend is responsible for room-code validation, expiration checks, and accepting or rejecting room updates. PostgreSQL stores room state. Socket.IO sends updates between clients connected to the same room.

```text
+--------------------+     HTTP + Socket.IO     +--------------------+      Prisma      +--------------------+
| Browser            | <---------------------> | Express backend    | <-------------> | PostgreSQL         |
| React app          |                          | Room rules + live  |                 | Room state         |
+--------------------+                          | events             |                 +--------------------+
                                                +--------------------+
```

## 4. Modules and responsibilities

| Module / area | Responsibility | Important dependencies or boundaries |
| --- | --- | --- |
| Frontend | Create and join rooms; display and edit shared text. | Communicates with the backend over HTTP and Socket.IO. |
| Backend | Create and validate rooms, persist changes, enforce expiration, and broadcast updates. | The trusted boundary for room rules; accesses PostgreSQL through Prisma. |
| Database | Persist room code, text, and timestamps. | Reachable by the backend through the Compose network. |

## 5. Repository structure

The repository keeps the frontend and backend directly under the project root:

```text
client/
  src/
    components/   Home and room screens, shared wordmark
    hooks/        Room connection and live update behavior
    lib/          API, clipboard, and app configuration helpers
    types/        Shared room and Socket.IO event types
    App.tsx       App navigation and room creation
server/           Express API, Socket.IO, and Prisma database layer
```

## 6. Local runtime and Docker

- Docker Compose runs the frontend, backend, and PostgreSQL as separate services.
- PostgreSQL data is stored in a named volume so it survives container restarts.
- The backend connects to PostgreSQL over the Compose network using environment-based configuration.
- Service health checks and startup dependencies are used where needed.
- Frontend and backend Dockerfiles use multi-stage builds as part of the Docker learning goals.

## 7. Security

- Treat all browser input, including room codes and text, as untrusted. The backend validates room operations and checks expiration before allowing access or updates.
- Restrict HTTP and Socket.IO access to the exact frontend origins listed in `CLIENT_ORIGINS`. Room creation and socket join/update events have basic rate limits; these limits are in memory and apply to one server process.
- Room codes are generated with cryptographically secure randomness and protected by a unique database constraint.
- Use Prisma's parameterized database operations; do not build SQL queries by concatenating user input.
- No accounts or passwords are part of the MVP. Room codes act as temporary access tokens, so they should not be exposed beyond the people sharing the room.
- Keep database credentials in environment configuration and out of frontend code. The database is accessed by the backend, not directly by browsers.
- Expired rooms are rejected by the backend even if scheduled database cleanup has not run yet. Connected clients are notified or disconnected when their room expires.
