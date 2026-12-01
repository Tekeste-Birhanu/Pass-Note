import { useState, type FormEvent } from "react";
import Wordmark from "./Wordmark";

type HomeScreenProps = {
  onCreate: () => void;
  onJoin: (code: string) => void;
  busy: boolean;
  error: string;
};

export default function HomeScreen({
  onCreate,
  onJoin,
  busy,
  error,
}: HomeScreenProps) {
  const [roomCode, setRoomCode] = useState("");

  function joinRoom(event: FormEvent) {
    event.preventDefault();
    if (roomCode.length === 6 && !busy) onJoin(roomCode);
  }

  return (
    <main className="min-h-screen bg-[#f3f2ec] px-5 text-[#20251f] sm:px-8 lg:px-[72px]">
      <header className="flex h-[68px] items-center border-b border-[#d3d3ca] sm:h-20">
        <Wordmark />
      </header>

      <section
        className="mx-auto w-full max-w-[680px] pb-12 pt-[62px] sm:pb-[72px] sm:pt-[clamp(88px,13vh,150px)]"
        aria-labelledby="home-title"
      >
        <h1
          id="home-title"
          className="max-w-[650px] text-[48px] font-semibold leading-[1.02] tracking-[-0.055em] text-[#1e231e] sm:text-[clamp(48px,6vw,76px)]"
        >
          Share text between your devices.
        </h1>
        <p className="mt-4 text-base text-[#61685f] sm:mt-[22px] sm:text-lg">
          No account needed.
        </p>

        <button
          className="mt-11 flex min-h-[58px] w-full items-center justify-between border border-[#285b42] bg-[#285b42] px-5 text-base font-semibold text-white transition-colors hover:border-[#1f4935] hover:bg-[#1f4935] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#285b42] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:mt-[54px]"
          onClick={onCreate}
          disabled={busy}
        >
          {busy ? "Creating room…" : "Create a room"}
          <span className="text-[22px] font-normal" aria-hidden="true">
            →
          </span>
        </button>

        <form
          className="mt-[34px] border-t border-[#c9cbc2] pt-7 sm:mt-[42px]"
          onSubmit={joinRoom}
        >
          <label
            className="block text-[13px] font-semibold text-[#4e574e]"
            htmlFor="room-code"
          >
            Join with a room code
          </label>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_145px] sm:gap-0">
            <input
              className="h-[54px] min-w-0 border border-[#9fa49b] bg-[#f9f8f3] px-[17px] font-mono text-[17px] font-medium tracking-[0.16em] text-[#20251f] placeholder:text-[#989c94] focus:relative focus:z-10 focus:border-[#285b42] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#285b42] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              id="room-code"
              value={roomCode}
              onChange={(event) =>
                setRoomCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, "")
                    .slice(0, 6),
                )
              }
              placeholder="ABCD12"
              aria-label="Six-character room code"
              autoComplete="off"
              maxLength={6}
              disabled={busy}
            />
            <button
              className="h-[54px] border border-[#9fa49b] bg-[#f9f8f3] text-sm font-semibold text-[#263e30] transition-colors hover:bg-[#e6e8df] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#285b42] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:-ml-px"
              type="submit"
              disabled={busy || roomCode.length !== 6}
            >
              Join room
            </button>
          </div>
        </form>
        {error && (
          <p className="mt-[18px] text-sm text-[#a13c34]" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}
