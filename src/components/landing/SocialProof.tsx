"use client";

import { useTranslations } from "next-intl";

const TOOLS = [
  "nextjs",
  "typescript",
  "tailwind",
  "framerMotion",
  "groq",
  "vercel",
] as const;

export function SocialProof() {
  const t = useTranslations("socialProof");

  return (
    <section className="pb-16 pt-12 lg:pb-20 lg:pt-16">
      <div className="mx-auto max-w-[1110px] px-[18px]">
        <div className="flex flex-col items-center gap-6 animate-fade-in-up">
          <p className="font-heading text-lg font-bold text-navy">
            {t("label")}
          </p>

          <ul className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-3 rounded-2xl bg-surface px-5 py-5 shadow-md shadow-pool/10 ring-1 ring-border">
            {TOOLS.map((tool, index) => (
              <li key={tool} className="flex items-center gap-3">
                {index > 0 && (
                  <span
                    aria-hidden
                    className={`h-2.5 w-2.5 rounded-full ${index % 2 ? "bg-coral" : "bg-water"}`}
                  />
                )}
                <span className="text-base font-bold text-navy">
                  {t(`tools.${tool}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
