import { useEffect, useRef, useState } from "react";
import { maxTextLength } from "../lib/config";
import { copyToClipboard } from "../lib/clipboard";
import { useRoom } from "../hooks/useRoom";
import type { ConnectionState } from "../types/room";
import Wordmark from "./Wordmark";

type RoomScreenProps = {
  code: string;
  onGoHome: (message?: string) => void;
};

const connectionLabels: Record<ConnectionState, string> = {
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  expired: "Expired",
};

const connectionColors: Record<ConnectionState, string> = {
  connecting: "text-[#7b6024] [&>span]:bg-[#c3912f]",
  connected: "text-[#3d5d49] [&>span]:bg-[#3f825b]",
  reconnecting: "text-[#7b6024] [&>span]:bg-[#c3912f]",
  expired: "text-[#8d3d36] [&>span]:bg-[#b94c43]",
};

export default function RoomScreen({ code, onGoHome }: RoomScreenProps) {
  const { room, connection, saveState, expirationLabel, updateText } = useRoom(
    code,
    onGoHome,
  );
  const [copied, setCopied] = useState(false);
  const [textCopied, setTextCopied] = useState(false);
  const copyTimerRef = useRef<number | undefined>(undefined);
  const textCopyTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => {
    window.clearTimeout(copyTimerRef.current);
    window.clearTimeout(textCopyTimerRef.current);
  }, []);

  async function copyCode() {
    try {
      await copyToClipboard(code);
      setCopied(true);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function copyText() {
    if (!room) return;
    try {
      await copyToClipboard(room.text);
      setTextCopied(true);
      window.clearTimeout(textCopyTimerRef.current);
      textCopyTimerRef.current = window.setTimeout(
        () => setTextCopied(false),
        1800,
      );
    } catch {
      setTextCopied(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f3f2ec] text-[#20251f]">
      <header className="grid h-16 grid-cols-2 items-center border-b border-[#d3d3ca] px-[18px] sm:h-[72px] sm:grid-cols-[1fr_auto_1fr] sm:px-[clamp(20px,4vw,60px)]">
        <button
          className="flex w-fit items-center gap-[7px] px-[3px] py-2 text-sm font-medium text-[#4c554d] transition-colors hover:text-[#1f4935] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#285b42] focus-visible:ring-offset-2"
          onClick={() => onGoHome()}
        >
          <span aria-hidden="true">←</span>
          Home
        </button>
        <div className="hidden sm:block">
          <Wordmark />
        </div>
        <div
          className={`flex items-center justify-self-end gap-2 text-[13px] font-medium ${connectionColors[connection]}`}
          role="status"
        >
          <span className="size-[7px] rounded-full" aria-hidden="true" />
          {connectionLabels[connection]}
        </div>
      </header>

      <section
        className="mx-auto w-[calc(100%-36px)] max-w-[1120px] py-9 sm:w-[calc(100%-48px)] sm:pb-16 sm:pt-[52px]"
        aria-labelledby="room-code-heading"
      >
        <div className="mb-7 flex flex-col items-start gap-5 sm:mb-[34px] sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[#656c64]">Room code</p>
            <div className="mt-1.5 flex items-center gap-[14px] sm:gap-5">
              <h1
                id="room-code-heading"
                className="font-mono text-[34px] font-medium leading-none tracking-[0.1em] text-[#1f241f] sm:text-[clamp(34px,4vw,46px)]"
              >
                {code}
              </h1>
              <button
                className="border-b border-[#829086] pb-[5px] pt-2 text-[13px] font-semibold text-[#285b42] transition-colors hover:border-[#285b42] hover:text-[#193d2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#285b42] focus-visible:ring-offset-2"
                onClick={copyCode}
              >
                {copied ? "Copied" : "Copy code"}
              </button>
            </div>
          </div>
          <p className="text-xs font-medium text-[#656c64]">{expirationLabel}</p>
        </div>

        <div className="border-t-2 border-[#252b25] focus-within:border-[#387352]">
          <div className="flex items-center justify-between border-b border-[#d3d3ca]">
            <label
              className="block py-[14px] text-[13px] font-semibold text-[#4e574e]"
              htmlFor="shared-note"
            >
              Shared text
            </label>
            <button
              className="border-b border-[#829086] pb-[5px] pt-2 text-[13px] font-semibold text-[#285b42] transition-colors hover:border-[#285b42] hover:text-[#193d2b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#285b42] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={copyText}
              disabled={!room}
            >
              {textCopied ? "Copied" : "Copy text"}
            </button>
          </div>
          <textarea
            className="block min-h-[500px] w-full resize-y border-0 bg-transparent py-6 font-mono text-[15px] leading-[1.75] text-[#252b25] placeholder:text-[#92968d] focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-70 sm:min-h-[520px] sm:py-[30px] sm:text-base sm:leading-[1.8]"
            id="shared-note"
            value={room?.text ?? ""}
            onChange={(event) => updateText(event.target.value)}
            spellCheck="true"
            placeholder={connection === "connected" ? "Write or paste text here…" : "Connecting to room…"}
            disabled={!room || connection === "expired"}
            maxLength={maxTextLength}
          />
          <div
            className="flex justify-between border-t border-[#d3d3ca] py-2.5 font-mono text-xs text-[#747b72]"
            aria-live="polite"
          >
            <span>
              {saveState === "saving"
                ? "Saving…"
                : saveState === "error"
                  ? "Couldn’t save. Please wait, then try editing again."
                : saveState === "offline"
                  ? "Waiting for connection"
                  : "Saved"}
            </span>
            <span>
              {room
                ? `${room.text.length.toLocaleString()} / ${maxTextLength.toLocaleString()}`
                : ""}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
