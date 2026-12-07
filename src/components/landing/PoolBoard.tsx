"use client";

import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

interface Lane {
  prNumber: number;
  label: string;
  score: number;
}

// Real scores from the saved example report (honojs/hono), finish order.
const LANES: readonly Lane[] = [
  { prNumber: 5681, label: "fix(utils/body)", score: 83 },
  { prNumber: 5451, label: "fix(css)", score: 79 },
  { prNumber: 5680, label: "fix(streaming)", score: 71 },
  { prNumber: 5693, label: "feat(handler)", score: 69 },
  { prNumber: 5686, label: "feat(factory)", score: 61 },
];

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export function PoolBoard() {
  const t = useTranslations("hero.board");
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="w-full max-w-[520px] rounded-2xl bg-board p-4 shadow-xl shadow-board/40 ring-1 ring-white/10 sm:p-6"
      role="img"
      aria-label={t("aria")}
    >
      <div className="flex items-baseline justify-between text-sm font-semibold text-white/80">
        <span>{t("title")}</span>
        <span>{t("repo")}</span>
      </div>

      <ol className="mt-4 flex flex-col gap-2.5">
        {LANES.map((lane, index) => (
          <li
            key={lane.prNumber}
            className="relative flex h-12 items-center overflow-hidden rounded-lg bg-white/[0.07] pr-3"
          >
            <motion.div
              aria-hidden
              className="absolute inset-y-0 left-0 origin-left bg-water/70"
              style={{ width: `${lane.score}%` }}
              initial={reduceMotion ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: 1.4,
                delay: 0.5 + index * 0.18,
                ease: EASE_OUT,
              }}
            />
            <span className="relative z-10 flex h-full w-10 shrink-0 items-center justify-center bg-white/15 text-base font-bold text-white">
              {index + 1}
            </span>
            <span className="relative z-10 ml-3 min-w-0 flex-1 truncate text-sm font-semibold text-white">
              #{lane.prNumber} {lane.label}
            </span>
            <span className="relative z-10 ml-3 w-14 text-right font-led text-3xl font-black leading-none text-led tabular-nums">
              <AnimatedNumber value={lane.score} duration={1.6} />
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-4 text-xs text-white/70">{t("caption")}</p>
    </div>
  );
}
