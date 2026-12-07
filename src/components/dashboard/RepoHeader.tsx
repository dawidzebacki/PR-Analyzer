"use client";

import { useLocale, useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { ExternalLink, GitPullRequest, Calendar } from "lucide-react";
import { sectionVariants } from "@/lib/animations";

interface RepoHeaderProps {
  repoName: string;
  repoUrl: string;
  analyzedAt: string;
  prCount: number;
}

export function RepoHeader({
  repoName,
  repoUrl,
  analyzedAt,
  prCount,
}: RepoHeaderProps) {
  const t = useTranslations("dashboard");
  const locale = useLocale();

  const formattedDate = new Date(analyzedAt).toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <motion.header variants={sectionVariants}>
      <h1 className="font-heading text-[2rem] font-bold leading-[2.375rem] tracking-[-0.03rem] text-navy lg:text-[3rem] lg:leading-[3.375rem] lg:tracking-[-0.09rem]">
        {repoName}
      </h1>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-text-muted">
        <a
          href={repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
        >
          <ExternalLink className="h-4 w-4" />
          {t("viewOnGithub")}
        </a>

        <span className="h-4 w-px bg-border" />

        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-4 w-4" />
          {t("analyzedAt", { date: formattedDate })}
        </span>

        <span className="h-4 w-px bg-border" />

        <span className="inline-flex items-center gap-1.5">
          <GitPullRequest className="h-4 w-4" />
          {t("prCount", { count: prCount })}
        </span>
      </div>
    </motion.header>
  );
}
