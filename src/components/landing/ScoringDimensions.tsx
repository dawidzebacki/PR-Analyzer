"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { Zap, Sparkles, Shield } from "lucide-react";
import { SCORING_WEIGHTS } from "@/constants";

const DIMENSIONS = [
  {
    icon: Zap,
    key: "impact",
  },
  {
    icon: Sparkles,
    key: "aiLeverage",
  },
  {
    icon: Shield,
    key: "quality",
  },
] as const;

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.15 } },
};

const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
};

export function ScoringDimensions() {
  const t = useTranslations("scoring");

  return (
    <section id="scoring" className="bg-water-soft py-20 lg:py-28">
      <div className="mx-auto max-w-[1110px] px-[18px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="text-center"
        >
          <h2 className="font-heading text-[2rem] font-bold leading-[2.375rem] tracking-[-0.03rem] text-navy lg:text-[3rem] lg:leading-[3.375rem] lg:tracking-[-0.09rem]">
            {t("title")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-7 text-text-muted">
            {t("subtitle")}
          </p>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-3"
        >
          {DIMENSIONS.map((dim) => {
            const Icon = dim.icon;

            return (
              <motion.div
                key={dim.key}
                variants={fadeInUp}
                className="flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-lg shadow-pool/15"
              >
                <div className="flex items-center justify-between bg-pool px-6 py-4 text-white">
                  <span className="font-led text-5xl font-black leading-none text-led">
                    {Math.round(SCORING_WEIGHTS[dim.key] * 100)}%
                  </span>
                  <Icon className="h-8 w-8" aria-hidden />
                </div>
                <div className="p-6">
                  <h3 className="font-heading text-[1.5rem] font-bold leading-[1.875rem] tracking-[-0.03rem] text-navy">
                    {t(`${dim.key}.title`)}
                  </h3>
                  <p className="mt-3 text-base leading-6 text-text-muted">
                    {t(`${dim.key}.description`)}
                  </p>
                  <p className="mt-4 text-sm font-semibold text-pool">
                    {t("weightCaption")}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
