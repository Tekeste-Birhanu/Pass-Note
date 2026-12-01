# Learning Docker with PassNote

This guide explains the Docker setup used by PassNote, what happens when the app starts, and how to explore it. It is for anyone working on the project, whether Docker is new to them or not.

## The big picture

PassNote has three parts that need to run together:

1. The **web** app shows the page in a browser and syncs edits through Socket.IO.
2. The **server** creates rooms, checks expiration, saves text, and sends live updates.
3. The **database** stores room data in PostgreSQL.

Docker lets each part run in its own container while Compose starts them as one project. Imagine a small workshop: each service has its own workstation, and Compose makes sure the workstations are ready and can communicate.

## Four Docker words

- A **Dockerfile** is a set of instructions for packaging an app.
- An **image** is the package built by following those instructions. It contains the app and the tools it needs.
- A **container** is a running instance of an image.
- **Docker Compose** is the project manager: it reads `compose.yaml`, builds images when needed, and starts and connects the containers.

One image can be used to start more than one container, just as one recipe can produce several identical portions. In PassNote, we run one web container, one server container, and one PostgreSQL container.

## Start PassNote

Make sure Docker Desktop is open and its engine has finished starting. From the project root, run:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build
```

The environment file provides local settings such as the database name and ports. The Compose file also has defaults, so the project can run with those defaults if a `.env` file is absent. Keep real secrets out of Git; `.env` is ignored by Git.

Open `http://localhost:<WEB_PORT>` to create a room or join an existing room by code. The example configuration uses port 5173; if your `.env` sets `WEB_PORT=5180`, open `http://localhost:5180` instead.

## What happens when Compose starts

When you run `docker compose up --build`, Docker follows a startup sequence:

1. Compose reads `compose.yaml` and finds the `web`, `server`, and `db` services.
2. It builds the web and server images from their Dockerfiles. PostgreSQL uses the published `postgres:17-alpine` image.
3. It creates a private network for the project and a named volume for the database.
4. It starts PostgreSQL and checks that PostgreSQL is ready to accept connections.
5. It starts the server. The server generates Prisma Client, applies the database migration, and starts Express and Socket.IO.
6. The server health check calls `/health`, which checks the database connection. Once the server is healthy, Compose starts the web development server.

The order matters. If the server starts before PostgreSQL can accept connections, the app can fail during startup. Compose's health checks and dependencies help avoid that race.

## Where to find the setup

| File                               | What it teaches or configures                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------------- |
| `compose.yaml`                     | The three services, their ports, environment, networking, volumes, and startup checks. |
| `client/Dockerfile`                | How the React/Vite frontend image is built.                                            |
| `server/Dockerfile`                | How the Express/Socket.IO backend image is built and started.                          |
| `.env.example`                     | Example local settings for Compose.                                                    |
| `server/prisma/schema.prisma`      | The database model used by Prisma.                                                     |

## Ports: your computer and the containers

The port mapping in Compose has the form `computer:container`:

| Service | Mapping | What it means |
| --- | --- | --- |
| Web | `${WEB_PORT}:5173` | Your computer's web port reaches Vite on port 5173 inside the container. |
| Server | `${SERVER_PORT}:3000` | Your computer's server port reaches Express on port 3000 inside the container. |
| Database | `${POSTGRES_PORT}:5432` | Your computer's database port reaches PostgreSQL on port 5432 inside the container. |

The browser is outside Docker, so it opens `http://localhost:<WEB_PORT>` and the web app uses `http://localhost:<SERVER_PORT>` for the server. For example, if `.env` has `WEB_PORT=5180` and `SERVER_PORT=3001`, use `http://localhost:5180` for the app. Inside Docker, the server connects to PostgreSQL at `db:5432`.

Why does the server use `db` instead of `localhost` for PostgreSQL? Inside a container, `localhost` means that same container. Compose provides DNS names for services, so the database container is reachable by the service name `db`.

```text
Your browser -- localhost:<WEB_PORT> --> web container
Your browser -- localhost:<SERVER_PORT> --> server container
                                      |
                                      +-- db:5432 --> PostgreSQL container
```

## Networking: how services find each other

Compose creates a private network for this project. Services on that network can contact one another using their Compose service names. The server's database URL uses a hostname like this:

```text
postgresql://...@db:5432/passnote
```

The name `db` is not a public website or a special PostgreSQL feature. It is the service name in `compose.yaml`, resolved by Docker's network.

## How the client code is organized

The client source is split into components and helpers, but Docker still runs it as one `web` service:

- `client/src/components/` contains the home screen, room screen, and wordmark.
- `client/src/hooks/useRoom.ts` manages the Socket.IO connection and live room state.
- `client/src/lib/` contains small helpers for API requests, configuration, and clipboard access.
- `client/src/App.tsx` coordinates room creation and which screen is shown.

More source files do not require more containers. The client Dockerfile packages the whole `client/` folder into the web image.

## Volumes: keeping data and sharing code

Docker uses different kinds of storage here for different jobs:

- **Named volume - `postgres_data`:** Holds PostgreSQL's database files. It survives when containers are stopped or recreated, so room data is not lost on every restart.
- **Bind mounts - `./client` and `./server`:** Make the source folders on your computer visible inside the development containers. Vite and `tsx watch` can notice code changes and reload.
- **Dependency volumes - `/app/node_modules`:** Keep the container's installed packages inside Docker instead of mixing them with Windows files.

`docker compose down` stops and removes the project containers and network, but keeps the named database volume. `docker compose down -v` also removes that volume and deletes the local database data. Use `-v` only when you intend to erase it.

## Health checks and environment variables

The database health check runs `pg_isready`, which asks PostgreSQL whether it can accept connections. The server health check calls `/health`; that endpoint runs a small database query. Compose uses these results to decide when dependent services can start.

Environment variables configure the containers without hard-coding settings into the app. For example, `DATABASE_URL` tells the server how to reach PostgreSQL. Inside Docker, its host is `db`; your computer's `localhost` is not the right address from the server container.

## Development and production image stages

Both app Dockerfiles have multiple stages:

- `base` installs dependencies.
- `development` adds the source code and runs the development server.
- `build` creates compiled frontend or backend output.
- `production` packages output for running the app without the development server.

Compose currently selects `target: development`, because this setup is for local coding. The production stages are defined, but we have not built or run them yet. That will be a later Docker lesson.

## Commands to explore

Run these from the project root:

```powershell
docker compose ps
docker compose logs -f server
docker compose down
```

- `docker compose ps` lists this project's containers and their status. `healthy` means a configured health check is passing; `Up` means the container is running.
- `docker compose logs -f server` follows the server output. Look for Prisma applying the migration and Express listening on port 3000. Press `Ctrl+C` to stop following logs; it does not stop the containers.
- `docker compose down` stops the project containers. Start them again with `docker compose up`.

Use `docker compose up --build` after changing a Dockerfile, dependency list, or other image content. Ordinary source changes are shared through bind mounts and usually reload without rebuilding.

## What Docker has and has not done for PassNote

Docker currently runs the frontend, backend, and database together. It gives the project a repeatable environment and lets contributors practice images, containers, Compose, networking, volumes, environment variables, health checks, dependencies, and multi-stage builds.

Docker runs the app pieces; the room-sharing behavior is implemented by the application code in `client/` and `server/`.
