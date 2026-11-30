import "dotenv/config";
import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { prisma } from "./prisma.js";

const port = Number(process.env.PORT ?? 3000);
const clientOrigin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";

const app = express();
app.use(cors({ origin: clientOrigin }));
app.use(express.json());

app.get("/health", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.json({ status: "ok", database: "connected" });
  } catch {
    response.status(503).json({ status: "error", database: "unavailable" });
  }
});

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: clientOrigin },
});

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);
});

httpServer.listen(port, "0.0.0.0", () => {
  console.log(`PassNote server listening on port ${port}`);
});
