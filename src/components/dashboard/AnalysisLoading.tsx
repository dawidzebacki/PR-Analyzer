"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";

const STEPS = [
  { key: "step1" },
  { key: "step2" },
  { key: "step3" },
  { key: "step4" },
  { key: "step5" },
] as const;

const STEP_INTERVAL = 5000;
const FUN_FACT_KEYS = [
  "funFact1",
  "funFact2",
  "funFact3",
  "funFact4",
  "funFact5",
] as const;

export function AnalysisLoading() {
  const t = useTranslations("loading");
  const [activeStep, setActiveStep] = useState(0);
  const [funFactIndex, setFunFactIndex] = useState(() =>
    Math.floor(Math.random() * FUN_FACT_KEYS.length)
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveStep((prev) => {
        if (prev < STEPS.length - 1) return prev + 1;
        return prev;
      });
    }, STEP_INTERVAL);

    return () => clearInterval(interval);
  }, []);

  const isFinalizing = activeStep === STEPS.length - 1;

  useEffect(() => {
    const interval = setInterval(() => {
      setFunFactIndex((prev) => (prev + 1) % FUN_FACT_KEYS.length);
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  const reduceMotion = useReducedMotion();
  const currentLabel = t(STEPS[activeStep].key);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-[18px] py-12">
      <div className="w-full max-w-xl rounded-2xl bg-board p-5 shadow-xl shadow-board/30 ring-1 ring-white/10 sm:p-8">
        <p
          role="status"
          aria-live="polite"
          className="font-heading text-2xl font-extrabold leading-8 text-white sm:text-3xl sm:leading-9"
        >
          {currentLabel}
        </p>

        {/* Lanes */}
        <ol className="mt-6 flex flex-col gap-2.5" aria-hidden>
          {STEPS.map((step, laneIndex) => {
            const stage = ((activeStep + 1) / STEPS.length) * 100;
            const width = Math.max(8, Math.min(100, stage - laneIndex * 7));
            return (
              <li
                key={step.key}
                className="relative flex h-10 items-center overflow-hidden rounded-lg bg-white/[0.07]"
              >
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-lg bg-water/70"
                  initial={{ width: "0%" }}
                  animate={{ width: `${width}%` }}
                  transition={{ duration: reduceMotion ? 0 : 1.2, ease: [0.22, 1, 0.36, 1] }}
                />
                <span className="relative z-10 flex h-full w-10 items-center justify-center bg-white/15 text-sm font-bold text-white">
                  {laneIndex + 1}
                </span>
              </li>
            );
          })}
        </ol>

        {/* Stage dots */}
        <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {STEPS.map((step, index) => {
            const isCompleted = index < activeStep;
            const isActive = index === activeStep;
            return (
              <li
                key={step.key}
                className={`flex items-center gap-1.5 ${
                  isActive ? "font-semibold text-led" : isCompleted ? "text-white/90" : "text-white/60"
                }`}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <span
                    aria-hidden
                    className={`h-2 w-2 rounded-full ${isActive ? "bg-led" : "bg-white/40"}`}
                  />
                )}
                <span className="sr-only">{t(step.key)}</span>
                <span aria-hidden>{index + 1}/{STEPS.length}</span>
              </li>
            );
          })}
        </ul>

        <p className="mt-6 text-sm text-white/85">
          {isFinalizing ? t("finalizing") : t("progress")}
        </p>

        <div className="mt-3 min-h-10">
          <AnimatePresence mode="wait">
            <motion.p
              key={funFactIndex}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: reduceMotion ? 0 : 0.4 }}
              className="text-sm text-white/70"
            >
              {t(FUN_FACT_KEYS[funFactIndex])}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
