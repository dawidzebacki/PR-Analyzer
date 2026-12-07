"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Volume2, VolumeX } from "lucide-react";

const LANE_COUNT = 5;
const SCALE = 3;
const SPRITE_W = 28 * SCALE;
const SPRITE_H = 12 * SCALE;
const PAUSE_AFTER_EXIT_MS = 2500;
// Matches the swim-run keyframes: start 5rem left of the pool, exit 1rem past the right edge.
const RUN_START_PX = -80;
const RUN_END_OFFSET_PX = 16;
// Finish line: right-6 (24px from the edge), the nose touches it.
const FINISH_FROM_RIGHT_PX = 24;

// Cap and trunks color per swimmer; skin stays the same.
const OUTFITS = [
  { cap: "fill-surface", trunks: "fill-coral" },
  { cap: "fill-led", trunks: "fill-board" },
  { cap: "fill-coral", trunks: "fill-surface" },
  { cap: "fill-surface", trunks: "fill-primary" },
  { cap: "fill-water", trunks: "fill-led" },
] as const;

// Fixed burst directions keep server and client markup identical.
const CONFETTI = [
  { dx: -46, dy: -52, color: "bg-led" },
  { dx: -22, dy: -70, color: "bg-coral" },
  { dx: 0, dy: -80, color: "bg-surface" },
  { dx: 24, dy: -68, color: "bg-water" },
  { dx: 48, dy: -50, color: "bg-led" },
  { dx: -60, dy: -22, color: "bg-surface" },
  { dx: 60, dy: -24, color: "bg-coral" },
  { dx: -38, dy: 8, color: "bg-water" },
  { dx: 40, dy: 10, color: "bg-led" },
  { dx: -10, dy: 26, color: "bg-coral" },
  { dx: 14, dy: 30, color: "bg-surface" },
  { dx: -70, dy: -44, color: "bg-led" },
  { dx: 72, dy: -40, color: "bg-water" },
  { dx: 0, dy: -44, color: "bg-coral" },
] as const;

interface Round {
  id: number;
  durations: number[];
  winner: number;
}

function planRound(id: number, previousWinner: number | null): Round {
  const lanes = Array.from({ length: LANE_COUNT }, (_, i) => i);
  const candidates = lanes.filter((lane) => lane !== previousWinner);
  const winner = candidates[Math.floor(Math.random() * candidates.length)];
  const durations = lanes.map((lane) =>
    lane === winner ? 9.4 + Math.random() * 0.4 : 10.6 + Math.random() * 2.6,
  );
  return { id, durations, winner };
}

function Sprite({ cap, trunks }: { cap: string; trunks: string }) {
  const near = "fill-skin";
  const far = "fill-skin/80";

  return (
    <svg
      viewBox="0 0 28 12"
      width={SPRITE_W}
      height={SPRITE_H}
      shapeRendering="crispEdges"
      aria-hidden
    >
      {/* Water: foam under the body, ripples, bow wave */}
      <rect x="0" y="9" width="27" height="1" className="fill-surface/45" />
      <rect x="3" y="10" width="19" height="1" className="fill-surface/25" />
      <rect x="25" y="8" width="2" height="1" className="fill-surface/80" />
      <rect x="26" y="7" width="1" height="1" className="fill-surface" />

      {/* Legs, trunks, back, shoulder */}
      <rect x="1" y="8" width="5" height="1" className="fill-skin/70" />
      <rect x="0" y="9" width="3" height="1" className="fill-skin/50" />
      <rect x="6" y="7" width="3" height="2" className={trunks} />
      <rect x="9" y="7" width="8" height="2" className="fill-skin" />
      <rect x="15" y="6" width="5" height="2" className="fill-skin" />

      {/* Head: face, swim cap with strap, eye */}
      <rect x="20" y="4" width="5" height="4" className="fill-skin" />
      <rect x="20" y="2" width="5" height="2" className={cap} />
      <rect x="20" y="4" width="1" height="2" className={cap} />
      <rect x="23" y="5" width="1" height="1" className="fill-board" />
      <rect x="24" y="7" width="1" height="1" className="fill-skin/60" />

      {/* Frame 1: far arm reaches ahead at the surface, kick up */}
      <g className="animate-swim-f1">
        <rect x="22" y="8" width="6" height="1" className={far} />
        <rect x="0" y="6" width="1" height="1" className="fill-surface" />
        <rect x="1" y="5" width="1" height="1" className="fill-surface/80" />
        <rect x="3" y="6" width="1" height="1" className="fill-surface/70" />
        <rect x="2" y="7" width="1" height="1" className="fill-surface" />
      </g>
      {/* Frame 2: near arm pulls under water, kick down */}
      <g className="animate-swim-f2">
        <rect x="12" y="9" width="7" height="1" className="fill-skin/60" />
        <rect x="0" y="8" width="2" height="1" className="fill-surface" />
        <rect x="1" y="10" width="2" height="1" className="fill-surface/70" />
        <rect x="4" y="7" width="1" height="1" className="fill-surface/60" />
      </g>
      {/* Frame 3: near arm reaches ahead at the surface, kick up */}
      <g className="animate-swim-f3">
        <rect x="22" y="8" width="6" height="1" className={near} />
        <rect x="0" y="6" width="1" height="1" className="fill-surface" />
        <rect x="1" y="5" width="1" height="1" className="fill-surface/80" />
        <rect x="3" y="6" width="1" height="1" className="fill-surface/70" />
        <rect x="2" y="7" width="1" height="1" className="fill-surface" />
      </g>
      {/* Frame 4: far arm pulls under water, kick down */}
      <g className="animate-swim-f4">
        <rect x="12" y="9" width="7" height="1" className="fill-skin/80" />
        <rect x="0" y="8" width="2" height="1" className="fill-surface" />
        <rect x="1" y="10" width="2" height="1" className="fill-surface/70" />
        <rect x="4" y="7" width="1" height="1" className="fill-surface/60" />
      </g>
    </svg>
  );
}

function playFanfare(ctx: AudioContext) {
  const notes = [
    { f: 523.25, t: 0, d: 0.12 },
    { f: 659.25, t: 0.13, d: 0.12 },
    { f: 783.99, t: 0.26, d: 0.12 },
    { f: 1046.5, t: 0.39, d: 0.4 },
  ];
  const now = ctx.currentTime;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = note.f;
    gain.gain.setValueAtTime(0.0001, now + note.t);
    gain.gain.exponentialRampToValueAtTime(0.035, now + note.t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.t + note.d);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + note.t);
    osc.stop(now + note.t + note.d + 0.05);
  }
}

export function PoolRace() {
  const t = useTranslations("hero.sound");
  const [round, setRound] = useState<Round | null>(null);
  const [winnerShown, setWinnerShown] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const soundOnRef = useRef(false);
  const lastWinnerRef = useRef<number | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);

  // First round starts on the client only, so server markup stays empty.
  useEffect(() => {
    const layer = layerRef.current;
    const syncRunEnd = () => {
      layer?.style.setProperty(
        "--run-end",
        `${(layer?.clientWidth ?? window.innerWidth) + RUN_END_OFFSET_PX}px`,
      );
    };
    syncRunEnd();
    window.addEventListener("resize", syncRunEnd);

    const first = planRound(0, null);
    lastWinnerRef.current = first.winner;
    setRound(first);

    return () => window.removeEventListener("resize", syncRunEnd);
  }, []);

  useEffect(() => {
    if (!round) return;
    setWinnerShown(false);
    // Swimmers keep going past the line and leave the screen, so the winner
    // is declared when the nose crosses the line, not when the run ends.
    const width = layerRef.current?.clientWidth ?? window.innerWidth;
    const runStart = RUN_START_PX;
    const runEnd = width + RUN_END_OFFSET_PX;
    const crossAt = width - FINISH_FROM_RIGHT_PX - SPRITE_W;
    const crossFraction = (crossAt - runStart) / (runEnd - runStart);
    const winnerMs = round.durations[round.winner] * 1000 * crossFraction;
    const lastMs = Math.max(...round.durations) * 1000;

    const winTimer = window.setTimeout(() => {
      setWinnerShown(true);
      if (soundOnRef.current && audioRef.current) {
        playFanfare(audioRef.current);
      }
    }, winnerMs);

    const nextTimer = window.setTimeout(() => {
      const next = planRound(round.id + 1, lastWinnerRef.current);
      lastWinnerRef.current = next.winner;
      setRound(next);
    }, lastMs + PAUSE_AFTER_EXIT_MS);

    return () => {
      window.clearTimeout(winTimer);
      window.clearTimeout(nextTimer);
    };
  }, [round]);

  const toggleSound = useCallback(() => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    setSoundOn(next);
    if (next) {
      // Created inside the click, so the browser allows audio.
      audioRef.current ??= new AudioContext();
      void audioRef.current.resume();
      playFanfare(audioRef.current);
    }
  }, []);

  return (
    <>
      <div
        ref={layerRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden [container-type:inline-size] motion-reduce:hidden"
      >
        {/* Finish line */}
        <div className="absolute inset-y-0 right-6 w-4 bg-[conic-gradient(var(--color-surface)_25%,var(--color-board)_0_50%,var(--color-surface)_0_75%,var(--color-board)_0)] bg-[length:16px_16px] opacity-60" />

        {round &&
          Array.from({ length: LANE_COUNT }, (_, lane) => {
            const isWinner = winnerShown && lane === round.winner;
            const top = `calc(${((lane + 0.5) / LANE_COUNT) * 100}% - ${SPRITE_H / 2}px)`;
            return (
              <div key={`${round.id}-${lane}`}>
                <div
                  className={`absolute left-0 transition-opacity duration-500 ${
                    isWinner ? "opacity-100" : "opacity-90"
                  }`}
                  style={{
                    top,
                    animation: `swim-run ${round.durations[lane]}s linear forwards`,
                  }}
                >
                  <Sprite {...OUTFITS[lane % OUTFITS.length]} />
                </div>

                {isWinner && (
                  <div
                    className="absolute right-8"
                    style={{ top: `calc(${((lane + 0.5) / LANE_COUNT) * 100}%)` }}
                  >
                    {CONFETTI.map((piece, i) => (
                      <span
                        key={i}
                        className={`absolute h-2 w-2 ${piece.color} animate-confetti-pop`}
                        style={
                          {
                            "--dx": `${piece.dx}px`,
                            "--dy": `${piece.dy}px`,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        aria-label={soundOn ? t("off") : t("on")}
        className="absolute right-4 top-3 z-20 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-board/70 text-white transition-colors duration-300 hover:bg-board hover:text-led motion-reduce:hidden"
      >
        {soundOn ? (
          <Volume2 className="h-5 w-5" aria-hidden />
        ) : (
          <VolumeX className="h-5 w-5" aria-hidden />
        )}
      </button>
    </>
  );
}
