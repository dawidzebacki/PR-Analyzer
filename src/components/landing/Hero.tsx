"use client";

import { useTranslations } from "next-intl";
import { HeroForm } from "./HeroForm";
import { PoolBoard } from "./PoolBoard";
import { PoolRace } from "./PoolRace";

export function Hero() {
  const t = useTranslations("hero");

  return (
    <section className="relative overflow-hidden bg-pool pb-16 pt-12 text-white lg:pb-24 lg:pt-20">
      {/* Water: lane bands with lane-rope dividers */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(180deg,transparent_0,transparent_calc(20%-3px),var(--color-water)_calc(20%-3px),var(--color-water)_20%)] opacity-25"
      />
      <PoolRace />
      <div className="relative mx-auto max-w-[1110px] px-[18px]">
        <div className="flex flex-col items-center gap-12 lg:flex-row lg:items-center lg:gap-14">
          <div className="flex flex-1 flex-col items-center text-center lg:items-start lg:text-left">
            <h1 className="font-heading text-[2.5rem] font-extrabold leading-[2.875rem] tracking-[-0.06rem] text-white lg:text-[4.25rem] lg:leading-[4.5rem] lg:tracking-[-0.12rem] animate-fade-in-up text-balance">
              {t("title")}
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-7 text-white/85 lg:text-xl lg:leading-8 animate-fade-in-up [animation-delay:0.1s]">
              {t("subtitle")}
            </p>

            <HeroForm
              inputPlaceholder={t("inputPlaceholder")}
              inputHint={t("inputHint")}
              ctaText={t("cta")}
              exampleText={t("seeExample")}
            />

            <p className="mt-4 text-sm leading-5 text-white/80 animate-fade-in-up [animation-delay:0.3s]">
              {t("trust")}
            </p>
          </div>

          <div className="flex w-full justify-center lg:flex-1 animate-fade-in-up [animation-delay:0.3s]">
            <PoolBoard />
          </div>
        </div>
      </div>
    </section>
  );
}
