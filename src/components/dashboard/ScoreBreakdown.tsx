"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import { Flame, Bot, ShieldCheck } from "lucide-react";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { SCORING_WEIGHTS } from "@/constants";
import type { PRScore } from "@/types/scoring";
import {
  itemContainerVariants,
  itemVariants,
  sectionVariants,
} from "@/lib/animations";

interface ScoreBreakdownProps {
  scores: PRScore;
}

const DIMENSIONS = [
  { key: "impact" as const, icon: Flame, weight: SCORING_WEIGHTS.impact },
  { key: "aiLeverage" as const, icon: Bot, weight: SCORING_WEIGHTS.aiLeverage },
  { key: "quality" as const, icon: ShieldCheck, weight: SCORING_WEIGHTS.quality },
] as const;

function ScoreLane({
  score,
  label,
  index,
}: {
  score: number;
  label: string;
  index: number;
}) {
  return (
    <li className="relative flex h-14 items-center overflow-hidden rounded-lg bg-white/[0.07] pr-3">
      <motion.div
        aria-hidden
        className="absolute inset-y-0 left-0 origin-left bg-water/70"
        style={{ width: `${score}%` }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.1, delay: 0.3 + index * 0.2, ease: [0.22, 1, 0.36, 1] }}
      />
      <span className="relative z-10 flex h-full w-10 shrink-0 items-center justify-center bg-white/15 text-base font-bold text-white">
        {index + 1}
      </span>
      <span className="relative z-10 ml-3 min-w-0 flex-1 truncate text-sm font-semibold text-white">
        {label}
      </span>
      <span className="relative z-10 ml-3 w-14 text-right font-led text-3xl font-black leading-none text-led tabular-nums">
        <AnimatedNumber value={score} />
      </span>
    </li>
  );
}

export function ScoreBreakdown({ scores }: ScoreBreakdownProps) {
  const t = useTranslations("dashboard");

  const radarData = DIMENSIONS.map((dim) => ({
    dimension: t(dim.key),
    score: scores[dim.key],
    fullMark: 100,
  }));

  return (
    <motion.section
      variants={sectionVariants}
      className="space-y-6"
      aria-labelledby="score-breakdown-heading"
    >
      <h2
        id="score-breakdown-heading"
        className="font-heading text-[1.5rem] font-bold leading-[1.875rem] tracking-[-0.03rem] text-navy lg:text-[2rem] lg:leading-[2.375rem]"
      >
        {t("scoreBreakdown")}
      </h2>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Radar Chart */}
        <div className="flex items-center justify-center rounded-2xl bg-board py-8 shadow-xl shadow-board/30 ring-1 ring-white/10">
          <ResponsiveContainer width="100%" height={280}>
            <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
              <PolarGrid stroke="var(--color-surface)" strokeOpacity={0.2} />
              <PolarAngleAxis
                dataKey="dimension"
                tick={{ fill: "var(--color-surface)", fontSize: 13, fontWeight: 600 }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tick={false}
                axisLine={false}
                tickCount={6}
              />
              <Radar
                name="Score"
                dataKey="score"
                stroke="var(--color-led)"
                fill="var(--color-led)"
                fillOpacity={0.3}
                strokeWidth={2}
                isAnimationActive
                animationBegin={300}
                animationDuration={900}
                animationEasing="ease-out"
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Lanes */}
        <div className="flex flex-col justify-center rounded-2xl bg-board p-6 shadow-xl shadow-board/30 ring-1 ring-white/10">
          <ol className="flex flex-col gap-3">
            {DIMENSIONS.map((dim, index) => (
              <ScoreLane
                key={dim.key}
                index={index}
                score={scores[dim.key]}
                label={`${t(dim.key)} (${t("weight", { value: `${Math.round(dim.weight * 100)}%` })})`}
              />
            ))}
          </ol>
        </div>
      </div>

      {/* Dimension Cards */}
      <motion.div
        className="grid gap-6 md:grid-cols-3"
        variants={itemContainerVariants}
      >
        {DIMENSIONS.map((dim) => {
          const Icon = dim.icon;

          return (
            <motion.div key={dim.key} variants={itemVariants} className="h-full">
              <div className="flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-md shadow-pool/10 ring-1 ring-border">
                <div className="flex items-center justify-between bg-pool px-5 py-3 text-white">
                  <span className="font-led text-3xl font-black leading-none text-led">
                    {Math.round(dim.weight * 100)}%
                  </span>
                  <Icon className="h-6 w-6" aria-hidden />
                </div>
                <div className="flex flex-1 flex-col items-center gap-4 p-5 text-center">
                  <ScoreRing score={scores[dim.key]} size="sm" animated />
                  <div className="mt-auto">
                    <h3 className="font-heading text-lg font-bold text-navy">
                      {t(dim.key)}
                    </h3>
                    <p className="mt-1 text-sm text-text-muted">
                      {t(`${dim.key}Description`)}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </motion.section>
  );
}
