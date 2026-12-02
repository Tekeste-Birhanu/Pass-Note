export type Room = {
  code: string;
  text: string;
  expiresAt: string;
};

export type JoinRoomResponse =
  | { ok: true; room: Room }
  | { ok: false; error: "ROOM_NOT_FOUND" | "ROOM_EXPIRED" | "SERVER_ERROR" | "RATE_LIMITED" };

export type UpdateRoomResponse =
  | { ok: true }
  | { ok: false; error: "INVALID_TEXT" | "ROOM_EXPIRED" | "NOT_IN_ROOM" | "SERVER_ERROR" | "RATE_LIMITED" };

export interface ServerEvents {
  "room:text": (payload: { text: string }) => void;
  "room:expired": () => void;
}

export interface ClientEvents {
  "room:join": (
    payload: { code: string },
    acknowledge: (response: JoinRoomResponse) => void,
  ) => void;
  "room:update": (
    payload: { code: string; text: string },
    acknowledge: (response: UpdateRoomResponse) => void,
  ) => void;
}

export type ConnectionState = "connecting" | "connected" | "reconnecting" | "expired";
export type SaveState = "saved" | "saving" | "offline" | "error";
