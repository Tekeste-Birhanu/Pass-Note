import { useCallback, useState } from "react";
import HomeScreen from "./components/HomeScreen";
import RoomScreen from "./components/RoomScreen";
import { createRoom as createRoomRequest } from "./lib/api";

export default function App() {
  const [roomCode, setRoomCode] = useState<string | null>(() => {
    const code = new URLSearchParams(window.location.search).get("room");
    return code && /^[A-Za-z0-9]{6}$/.test(code) ? code.toUpperCase() : null;
  });
  const [busy, setBusy] = useState(false);
  const [homeError, setHomeError] = useState("");

  const leaveRoom = useCallback((message = "") => {
    window.history.replaceState({}, "", window.location.pathname);
    setRoomCode(null);
    setHomeError(message);
  }, []);

  async function handleCreateRoom() {
    setBusy(true);
    setHomeError("");

    try {
      const room = await createRoomRequest();
      window.history.replaceState({}, "", `?room=${room.code}`);
      setRoomCode(room.code);
    } catch (error) {
      setHomeError(
        error instanceof Error
          ? error.message
          : "Could not create a room. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleJoinRoom(code: string) {
    setHomeError("");
    window.history.replaceState({}, "", `?room=${code}`);
    setRoomCode(code);
  }

  return roomCode ? (
    <RoomScreen key={roomCode} code={roomCode} onGoHome={leaveRoom} />
  ) : (
    <HomeScreen
      onCreate={handleCreateRoom}
      onJoin={handleJoinRoom}
      busy={busy}
      error={homeError}
    />
  );
}
