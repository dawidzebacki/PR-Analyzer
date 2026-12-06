"use client";

import { useTranslations } from "next-intl";

interface AnalysisWaitHintProps {
  className?: string;
}

export function AnalysisWaitHint({ className = "text-text-muted" }: AnalysisWaitHintProps) {
  const t = useTranslations("common");

  return (
    <p role="status" className={`mt-3 text-sm ${className}`}>
      {t("loadingHint")}
    </p>
  );
}
