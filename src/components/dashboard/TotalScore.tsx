"use client";

import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { Trophy } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Badge } from "@/components/ui/Badge";
import { sectionVariants } from "@/lib/animations";
import type { PRAnalysis, PRScore } from "@/types/scoring";

interface TotalScoreProps {
  score: number;
  scores: PRScore;
  prs: PRAnalysis[];
}

interface Lane {
  id: string;
  label: string;
  value: number;
}

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const LANE_STEP = 0.28;

function getScoreTier(score: number) {
  if (score >= 90) return { key: "above90" as const, variant: "success" as const };
  if (score >= 70) return { key: "above70" as const, variant: "success" as const };
  if (score >= 40) return { key: "above40" as const, variant: "warning" as const };
  return { key: "below40" as const, variant: "error" as const };
}

export function TotalScore({ score, scores, prs }: TotalScoreProps) {
  const t = useTranslations("dashboard");
  const reduceMotion = useReducedMotion();
  const tier = getScoreTier(score);

  const isRace = prs.length >= 2;
  const lanes: Lane[] = isRace
    ? [...prs]
        .sort((a, b) => b.scores.total - a.scores.total)
        .map((pr) => ({
          id: String(pr.number),
          label: `#${pr.number} ${pr.title}`,
          value: Math.round(pr.scores.total),
        }))
    : [
        { id: "impact", label: t("impact"), value: Math.round(scores.impact) },
        { id: "aiLeverage", label: t("aiLeverage"), value: Math.round(scores.aiLeverage) },
        { id: "quality", label: t("quality"), value: Math.round(scores.quality) },
      ];

  // Last place swims first, the winner touches the wall last.
  const delayFor = (rank: number) =>
    reduceMotion ? 0 : 0.5 + (lanes.length - 1 - rank) * LANE_STEP;
  const winnerDelay = reduceMotion ? 0 : 0.5 + lanes.length * LANE_STEP;

  return (
    <motion.section variants={sectionVariants} aria-labelledby="total-score-heading">
      <div className="grid gap-8 rounded-2xl bg-board p-6 text-white shadow-xl shadow-board/30 ring-1 ring-white/10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12 lg:p-10">
        <div className="flex flex-col justify-center gap-4">
          <h2
            id="total-score-heading"
            className="font-heading text-xl font-bold text-white/85"
          >
            {t("totalScore")}
          </h2>
          <div className="flex items-baseline gap-3">
            <AnimatedNumber
              value={Math.round(score)}
              duration={1.8}
              className="font-led text-[6rem] font-black leading-none text-led tabular-nums lg:text-[8rem]"
            />
            <span className="text-xl font-semibold text-white/70">/ 100</span>
          </div>
          <div>
            <Badge variant={tier.variant} size="md">
              {t(tier.key)}
            </Badge>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white/85">
            {isRace ? t("finishOrder") : t("scoreLanes")}
          </h3>
          <ol className="mt-3 flex flex-col gap-2.5">
            {lanes.map((lane, rank) => {
              const isWinner = isRace && rank === 0;
              return (
                <li
                  key={lane.id}
                  className={`relative flex h-12 items-center overflow-hidden rounded-lg pr-3 ${
                    isWinner ? "bg-led/20 ring-1 ring-led" : "bg-white/[0.07]"
                  }`}
                >
                  <motion.div
                    aria-hidden
                    className={`absolute inset-y-0 left-0 origin-left ${
                      isWinner ? "bg-led/60" : "bg-water/70"
                    }`}
                    style={{ width: `${lane.value}%` }}
                    initial={reduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 1.1, delay: delayFor(rank), ease: EASE_OUT }}
                  />
                  <span className="relative z-10 flex h-full w-10 shrink-0 items-center justify-center bg-white/15 text-base font-bold">
                    {isWinner ? (
                      <motion.span
                        initial={reduceMotion ? false : { scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: winnerDelay, type: "spring", stiffness: 300, damping: 14 }}
                      >
                        <Trophy className="h-5 w-5 text-led" aria-label={t("winner")} />
                      </motion.span>
                    ) : (
                      rank + 1
                    )}
                  </span>
                  <span className="relative z-10 ml-3 min-w-0 flex-1 truncate text-sm font-semibold">
                    {lane.label}
                  </span>
                  <span className="relative z-10 ml-3 w-14 text-right font-led text-3xl font-black leading-none text-led tabular-nums">
                    {lane.value}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </motion.section>
  );
}
