"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { TotalScore } from "@/components/dashboard/TotalScore";
import { ScoreBreakdown } from "@/components/dashboard/ScoreBreakdown";
import { PRCard } from "@/components/dashboard/PRCard";
import exampleReport from "@/data/exampleReport.json";
import type { RepoAnalysis } from "@/types/scoring";

const REPORT = exampleReport as RepoAnalysis;

export function DashboardPreview() {
  const t = useTranslations("preview");

  return (
    <section id="preview" className="bg-background py-20 lg:py-28">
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
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, ease: "easeOut", delay: 0.15 }}
          className="mt-16 space-y-10"
        >
          <TotalScore score={REPORT.totalScore} scores={REPORT.scores} prs={REPORT.prs} />
          <ScoreBreakdown scores={REPORT.scores} />
          <PRCard pr={REPORT.prs[0]} repoUrl={REPORT.repoUrl} />
        </motion.div>
      </div>
    </section>
  );
}
