import "dotenv/config";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { randomInt } from "node:crypto";
import { createServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { prisma } from "./prisma.js";

const port = Number(process.env.PORT ?? 3000);
const roomLifetimeMs = 24 * 60 * 60 * 1000;
const roomCodeAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const roomCodeLength = 6;
const maxTextLength = 100_000;
const allowedOrigins = (process.env.CLIENT_ORIGINS ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const socketRateLimits = {
  join: { limit: 20, windowMs: 60 * 1000 },
  update: { limit: 20, windowMs: 1000 },
} as const;

type RoomSnapshot = {
  code: string;
  text: string;
  expiresAt: string;
};

type JoinRoomResponse =
  | { ok: true; room: RoomSnapshot }
  | { ok: false; error: "ROOM_NOT_FOUND" | "ROOM_EXPIRED" | "SERVER_ERROR" | "RATE_LIMITED" };

type UpdateRoomResponse =
  | { ok: true }
  | { ok: false; error: "INVALID_TEXT" | "ROOM_EXPIRED" | "NOT_IN_ROOM" | "SERVER_ERROR" | "RATE_LIMITED" };

type RateLimitBucket = { count: number; resetAt: number };

interface ClientToServerEvents {
  "room:join": (
    payload: { code: string },
    acknowledge: (response: JoinRoomResponse) => void,
  ) => void;
  "room:update": (
    payload: { code: string; text: string },
    acknowledge: (response: UpdateRoomResponse) => void,
  ) => void;
}

interface ServerToClientEvents {
  "room:text": (payload: { text: string }) => void;
  "room:expired": () => void;
}

interface SocketData {
  roomCode?: string;
}

type PassNoteSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

const app = express();
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "110kb" }));
const createRoomLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many rooms created. Please wait and try again." },
});

app.get("/health", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.json({ status: "ok", database: "connected" });
  } catch {
    response.status(503).json({ status: "error", database: "unavailable" });
  }
});

app.post("/api/rooms", createRoomLimiter, async (_request, response) => {
  const expiresAt = new Date(Date.now() + roomLifetimeMs);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateRoomCode();

    try {
      const room = await prisma.room.create({
        data: { code, expiresAt },
        select: { code: true, text: true, expiresAt: true },
      });

      response.status(201).json(toRoomSnapshot(room));
      return;
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        console.error("Could not create room", error);
        response.status(500).json({ error: "Could not create a room. Please try again." });
        return;
      }
    }
  }

  response.status(503).json({ error: "Could not create a unique room code. Please try again." });
});

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
  httpServer,
  {
    cors: { origin: allowedOrigins },
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      callback(null, !origin || allowedOrigins.includes(origin));
    },
  },
);

const roomUpdateQueues = new Map<string, Promise<unknown>>();

io.on("connection", (socket: PassNoteSocket) => {
  socket.on("room:join", async ({ code }, acknowledge) => {
    try {
      if (!checkRateLimit(
        `socket-join:${getClientIp(socket)}`,
        socketRateLimits.join.limit,
        socketRateLimits.join.windowMs,
      ).allowed) {
        acknowledge({ ok: false, error: "RATE_LIMITED" });
        return;
      }

      const normalizedCode = normalizeRoomCode(code);
      if (!normalizedCode) {
        acknowledge({ ok: false, error: "ROOM_NOT_FOUND" });
        return;
      }

      const room = await prisma.room.findFirst({
        where: { code: normalizedCode, expiresAt: { gt: new Date() } },
        select: { code: true, text: true, expiresAt: true },
      });

      if (!room) {
        const existingRoom = await prisma.room.findUnique({
          where: { code: normalizedCode },
          select: { expiresAt: true },
        });
        if (existingRoom && existingRoom.expiresAt <= new Date()) {
          await removeExpiredRoom(normalizedCode);
          acknowledge({ ok: false, error: "ROOM_EXPIRED" });
        } else {
          acknowledge({ ok: false, error: "ROOM_NOT_FOUND" });
        }
        return;
      }

      if (socket.data.roomCode) {
        await socket.leave(socket.data.roomCode);
      }
      await socket.join(room.code);
      socket.data.roomCode = room.code;
      acknowledge({ ok: true, room: toRoomSnapshot(room) });
    } catch (error) {
      console.error("Could not join room", error);
      acknowledge({ ok: false, error: "SERVER_ERROR" });
    }
  });

  socket.on("room:update", async ({ code, text }, acknowledge) => {
    if (!checkRateLimit(
      `socket-update:${getClientIp(socket)}`,
      socketRateLimits.update.limit,
      socketRateLimits.update.windowMs,
    ).allowed) {
      acknowledge({ ok: false, error: "RATE_LIMITED" });
      return;
    }

    const normalizedCode = normalizeRoomCode(code);

    if (typeof text !== "string" || text.length > maxTextLength) {
      acknowledge({ ok: false, error: "INVALID_TEXT" });
      return;
    }

    if (!normalizedCode || socket.data.roomCode !== normalizedCode) {
      acknowledge({ ok: false, error: "NOT_IN_ROOM" });
      return;
    }

    const previousUpdate = roomUpdateQueues.get(normalizedCode) ?? Promise.resolve();
    const currentUpdate = previousUpdate
      .catch(() => undefined)
      .then(async () => {
        const update = await prisma.room.updateMany({
          where: { code: normalizedCode, expiresAt: { gt: new Date() } },
          data: { text },
        });

        if (update.count === 0) {
          await removeExpiredRoom(normalizedCode);
          acknowledge({ ok: false, error: "ROOM_EXPIRED" });
          return;
        }

        socket.to(normalizedCode).emit("room:text", { text });
        acknowledge({ ok: true });
      });

    roomUpdateQueues.set(normalizedCode, currentUpdate);
    try {
      await currentUpdate;
    } catch (error) {
      console.error("Could not update room text", error);
      acknowledge({ ok: false, error: "SERVER_ERROR" });
    } finally {
      if (roomUpdateQueues.get(normalizedCode) === currentUpdate) {
        roomUpdateQueues.delete(normalizedCode);
      }
    }
  });
});

let cleanupRunning = false;
const cleanupTimer = setInterval(() => {
  void cleanupExpiredRooms();
}, 15_000);
cleanupTimer.unref();

async function cleanupExpiredRooms() {
  if (cleanupRunning) return;
  cleanupRunning = true;

  try {
    const now = new Date();
    const expiredRooms = await prisma.room.findMany({
      where: { expiresAt: { lte: now } },
      select: { code: true },
    });

    if (expiredRooms.length === 0) return;

    await prisma.room.deleteMany({
      where: { expiresAt: { lte: now } },
    });

    for (const { code } of expiredRooms) {
      io.to(code).emit("room:expired");
      io.in(code).disconnectSockets(true);
    }
  } catch (error) {
    console.error("Could not clean up expired rooms", error);
  } finally {
    cleanupRunning = false;
  }
}

async function removeExpiredRoom(code: string) {
  const result = await prisma.room.deleteMany({
    where: { code, expiresAt: { lte: new Date() } },
  });

  if (result.count > 0) {
    io.to(code).emit("room:expired");
    io.in(code).disconnectSockets(true);
  }
}

function generateRoomCode() {
  return Array.from({ length: roomCodeLength }, () =>
    roomCodeAlphabet[randomInt(roomCodeAlphabet.length)],
  ).join("");
}

function getClientIp(socket: PassNoteSocket) {
  const forwardedFor = socket.handshake.headers["x-forwarded-for"];
  if (process.env.NODE_ENV === "production" && forwardedFor) {
    const firstAddress = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
    const clientIp = firstAddress?.split(",")[0]?.trim();
    if (clientIp) return clientIp;
  }
  return socket.handshake.address;
}

const rateLimitBuckets = new Map<string, RateLimitBucket>();

function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (bucket.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

const rateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateLimitBuckets) {
    if (bucket.resetAt <= now) rateLimitBuckets.delete(key);
  }
}, 60_000);
rateLimitCleanup.unref();

function normalizeRoomCode(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const normalized = code.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(normalized) ? normalized : null;
}

function toRoomSnapshot(room: { code: string; text: string; expiresAt: Date }): RoomSnapshot {
  return { code: room.code, text: room.text, expiresAt: room.expiresAt.toISOString() };
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`PassNote server listening on port ${port}`);
});

async function shutdown() {
  clearInterval(cleanupTimer);
  clearInterval(rateLimitCleanup);
  io.close();
  await prisma.$disconnect();
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
