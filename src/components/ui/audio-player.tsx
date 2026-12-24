"use client";

import { useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

interface AudioPlayerProps {
  src: string | undefined;
  duration?: number;
  waveform?: number[];
}

const BARS = 40;

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Recordings carry up to 128 levels. Keep the loudest of each group so the bars fit the player. */
function fitBars(waveform?: number[]): number[] {
  if (!waveform?.length || waveform.length <= BARS) return waveform ?? [];
  const size = waveform.length / BARS;
  return Array.from({ length: BARS }, (_, i) => Math.max(...waveform.slice(Math.floor(i * size), Math.max(Math.floor(i * size) + 1, Math.floor((i + 1) * size)))));
}

export default function AudioPlayer({ src, duration, waveform }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loadedDuration, setLoadedDuration] = useState(0);
  const total = loadedDuration || duration || 0;
  const progress = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;
  const bars = useMemo(() => fitBars(waveform), [waveform]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    setFailed(false);
    audio.play().catch((err: unknown) => {
      // Pausing or leaving while it still loads is not a failure
      if ((err as { name?: string } | null)?.name !== "AbortError") setFailed(true);
    });
  };

  const seek = (seconds: number) => {
    if (!audioRef.current || !total) return;
    audioRef.current.currentTime = seconds;
    setCurrentTime(seconds);
  };

  return (
    <div className="flex w-[280px] max-w-full items-center gap-2.5 rounded-xl border border-border bg-card p-2.5 text-foreground">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setCurrentTime(0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        // Browser recordings can report an endless length; the saved duration is used then
        onLoadedMetadata={(e) => setLoadedDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-primary text-white hover:brightness-110"
      >
        {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} className="ml-0.5" fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="relative flex h-6 items-center gap-[2px]">
          {bars.length > 0 ? (
            bars.map((level, i) => (
              <span
                key={i}
                className={`min-w-px flex-1 rounded-full ${progress > 0 && (i / bars.length) * 100 <= progress ? "bg-link" : "bg-muted-foreground/35"}`}
                style={{ height: `${Math.min(100, Math.max(level * 100, 15))}%` }}
              />
            ))
          ) : (
            <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/25">
              <span className="block h-full rounded-full bg-link" style={{ width: `${progress}%` }} />
            </span>
          )}
          <input
            type="range"
            aria-label="Position in the voice note"
            min={0}
            max={total || 1}
            step="any"
            value={Math.min(currentTime, total || 1)}
            disabled={!total}
            onChange={(e) => seek(Number(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
        <div className="mt-1 flex justify-between text-[11px] leading-4 tabular-nums text-muted-foreground">
          {failed ? <span className="text-danger-ink">Can&apos;t play this voice note</span> : <span>{formatTime(currentTime)}</span>}
          <span>{formatTime(total)}</span>
        </div>
      </div>
    </div>
  );
}
