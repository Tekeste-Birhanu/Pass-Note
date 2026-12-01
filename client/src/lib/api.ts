import { serverUrl } from "./config";
import type { Room } from "../types/room";

export async function createRoom(): Promise<Room> {
  const response = await fetch(`${serverUrl}/api/rooms`, { method: "POST" });
  const payload = (await response.json()) as Room | { error?: string };

  if (!response.ok || !("code" in payload)) {
    throw new Error(
      "error" in payload && payload.error
        ? payload.error
        : "Could not create a room.",
    );
  }

  return payload;
}
