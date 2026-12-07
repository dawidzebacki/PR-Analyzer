"use client";

import { useTranslations } from "next-intl";
import { Link2, Brain, BarChart3 } from "lucide-react";

const STEPS = [
  { icon: Link2, key: "step1" },
  { icon: Brain, key: "step2" },
  { icon: BarChart3, key: "step3" },
] as const;

export function HowItWorks() {
  const t = useTranslations("howItWorks");

  return (
    <section id="howItWorks" className="bg-background py-20 lg:py-28">
      <div className="mx-auto max-w-[1110px] px-[18px]">
        <div className="text-center animate-fade-in-up">
          <h2 className="font-heading text-[2rem] font-bold leading-[2.375rem] tracking-[-0.03rem] text-navy lg:text-[3rem] lg:leading-[3.375rem] lg:tracking-[-0.09rem]">
            {t("title")}
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-7 text-text-muted">
            {t("subtitle")}
          </p>
        </div>

        <ol className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => {
            const Icon = step.icon;

            return (
              <li
                key={step.key}
                className="flex flex-col overflow-hidden rounded-2xl bg-surface shadow-md shadow-pool/10 ring-1 ring-border animate-fade-in-up"
                style={{ animationDelay: `${index * 0.15}s` }}
              >
                <div className="flex items-center justify-between bg-pool px-6 py-4 text-white">
                  <span className="font-led text-5xl font-black leading-none text-led">
                    {index + 1}
                  </span>
                  <Icon className="h-8 w-8" aria-hidden />
                </div>
                <div className="p-6">
                  <h3 className="font-heading text-[1.5rem] font-bold leading-[1.875rem] tracking-[-0.03rem] text-navy">
                    {t(`${step.key}.title`)}
                  </h3>
                  <p className="mt-3 text-base leading-6 text-text-muted">
                    {t(`${step.key}.description`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
