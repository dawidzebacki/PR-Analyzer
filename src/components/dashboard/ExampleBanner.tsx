"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { RepoAnalysis } from "@/types/scoring";

interface ExampleBannerProps {
  analysis: RepoAnalysis;
}

export function ExampleBanner({ analysis }: ExampleBannerProps) {
  const t = useTranslations("example");
  const locale = useLocale();
  const llm = analysis.prs.find((pr) => pr.llm)?.llm;

  const date = new Date(analysis.analyzedAt).toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  return (
    <div
      role="note"
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
        <Badge variant="warning">{t("badge")}</Badge>
        <p className="text-sm text-text-muted">
          {t("message", {
            count: analysis.prs.length,
            repo: analysis.repoName,
            date,
            model: llm?.model ?? "-",
            prompt: llm?.promptVersion ?? "-",
          })}
        </p>
      </div>
      <Link href="/" className="shrink-0">
        <Button variant="secondary">{t("cta")}</Button>
      </Link>
    </div>
  );
}
