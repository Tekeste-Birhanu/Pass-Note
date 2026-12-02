import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { maxTextLength, serverUrl } from "../lib/config";
import type {
  ClientEvents,
  ConnectionState,
  Room,
  SaveState,
  ServerEvents,
} from "../types/room";

type RoomSocket = Socket<ServerEvents, ClientEvents>;

export function useRoom(code: string, onUnavailable: (message: string) => void) {
  const [room, setRoom] = useState<Room | null>(null);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [now, setNow] = useState(Date.now());
  const socketRef = useRef<RoomSocket | null>(null);
  const saveTimerRef = useRef<number | undefined>(undefined);
  const expiredRef = useRef(false);

  useEffect(() => {
    const socket = io(serverUrl) as RoomSocket;
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnection("connecting");
      socket.emit("room:join", { code }, (response) => {
        if (!response.ok) {
          const message = response.error === "ROOM_EXPIRED"
            ? "This room has expired. Create a new room to keep sharing."
            : response.error === "SERVER_ERROR"
              ? "Could not load this room. Please try again."
              : response.error === "RATE_LIMITED"
                ? "Too many join attempts. Please wait and try again."
              : "We couldn’t find that room. Check the code and try again.";
          onUnavailable(message);
          return;
        }

        setRoom(response.room);
        setSaveState("saved");
        setConnection("connected");
      });
    });

    socket.on("disconnect", () => {
      setConnection("reconnecting");
      setSaveState("offline");
    });

    socket.on("connect_error", () => {
      setConnection("reconnecting");
      setSaveState("offline");
    });

    socket.on("room:text", ({ text }) => {
      setRoom((current) => current ? { ...current, text } : current);
      setSaveState("saved");
    });

    socket.on("room:expired", () => {
      expiredRef.current = true;
      setConnection("expired");
      onUnavailable("This room has expired. Create a new room to keep sharing.");
    });

    return () => {
      window.clearTimeout(saveTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [code, onUnavailable]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  function updateText(text: string) {
    if (!room || text.length > maxTextLength) return;

    setRoom({ ...room, text });
    setSaveState("saving");
    window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      const socket = socketRef.current;
      if (!socket?.connected || expiredRef.current) {
        setSaveState("offline");
        return;
      }

      socket.emit("room:update", { code, text }, (response) => {
        if (response.ok) {
          setSaveState("saved");
        } else if (response.error === "ROOM_EXPIRED") {
          expiredRef.current = true;
          setConnection("expired");
          onUnavailable("This room has expired. Create a new room to keep sharing.");
        } else {
          setSaveState(
            response.error === "SERVER_ERROR" || response.error === "RATE_LIMITED"
              ? "error"
              : "offline",
          );
        }
      });
    }, 250);
  }

  const secondsRemaining = room
    ? Math.max(0, Math.floor((Date.parse(room.expiresAt) - now) / 1000))
    : 0;
  const expirationLabel = secondsRemaining > 0
    ? `Expires in ${Math.floor(secondsRemaining / 3600)}h ${Math.floor((secondsRemaining % 3600) / 60)}m`
    : "Expired";

  return { room, connection, saveState, expirationLabel, updateText };
}
