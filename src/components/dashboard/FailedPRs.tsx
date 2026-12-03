"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { sectionVariants } from "@/lib/animations";
import type { FailedPR } from "@/types/scoring";

interface FailedPRsProps {
  failedPRs: FailedPR[];
  repoUrl: string;
}

export function FailedPRs({ failedPRs, repoUrl }: FailedPRsProps) {
  const t = useTranslations("dashboard");

  if (failedPRs.length === 0) return null;

  // A single-PR analysis stores the PR URL, a repo analysis the repo URL.
  const baseUrl = repoUrl.replace(/\/pull\/\d+.*$/, "").replace(/\/+$/, "");

  return (
    <motion.section
      variants={sectionVariants}
      className="space-y-4 rounded-xl border border-score-yellow/40 bg-score-yellow/10 p-6"
      aria-labelledby="failed-prs-heading"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-score-yellow" aria-hidden />
        <div className="space-y-1">
          <h2 id="failed-prs-heading" className="font-heading text-lg font-bold text-navy">
            {t("failedTitle", { count: failedPRs.length })}
          </h2>
          <p className="text-sm text-text-secondary">{t("failedSubtitle")}</p>
        </div>
      </div>

      <ul className="space-y-2">
        {failedPRs.map((pr) => (
          <li
            key={pr.number}
            className="flex flex-col gap-2 rounded-lg border border-border bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <a
              href={`${baseUrl}/pull/${pr.number}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-navy transition-colors hover:text-primary"
            >
              <span className="truncate">
                {t("prNumber", { number: pr.number })} {pr.title}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </a>
            <Badge variant="warning" size="sm">
              {t(`failureReason.${pr.reason}`)}
            </Badge>
          </li>
        ))}
      </ul>
    </motion.section>
  );
}
