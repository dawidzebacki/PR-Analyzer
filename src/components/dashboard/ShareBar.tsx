"use client";

import { useTranslations } from "next-intl";
import { Share2, FileJson, ImageDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { useToast } from "@/components/ui/Toast";
import type { RepoAnalysis } from "@/types/scoring";

interface ShareBarProps {
  analysis: RepoAnalysis;
}

export function ShareBar({ analysis }: ShareBarProps) {
  const t = useTranslations("dashboard");
  const tErrors = useTranslations("errors");
  const { showToast } = useToast();

  async function handleShare() {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("repo", analysis.repoUrl);
    const shareUrl = url.toString();

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(t("shareCopied"), "success");
    } catch {
      showToast(tErrors("CLIPBOARD_ERROR"), "error");
    }
  }

  function handleExportJson() {
    try {
      const blob = new Blob([JSON.stringify(analysis, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      triggerDownload(url, buildFileName(analysis, "json"));
      URL.revokeObjectURL(url);
      showToast(t("exportJsonSuccess"), "success");
    } catch {
      showToast(tErrors("EXPORT_ERROR"), "error");
    }
  }

  async function handleExportBadge() {
    try {
      const blob = await renderBadgeBlob(analysis);
      if (!blob) {
        showToast(tErrors("EXPORT_ERROR"), "error");
        return;
      }
      const url = URL.createObjectURL(blob);
      triggerDownload(url, buildFileName(analysis, "png"));
      URL.revokeObjectURL(url);
      showToast(t("exportBadgeSuccess"), "success");
    } catch {
      showToast(tErrors("EXPORT_ERROR"), "error");
    }
  }

  return (
    <div className="sticky top-[66px] z-30 border-b border-border bg-surface/90 py-3 backdrop-blur-md lg:top-[76px]">
      <Container>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="primary" size="sm" onClick={handleShare}>
            <Share2 className="mr-2 h-4 w-4" aria-hidden />
            {t("shareResults")}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportJson}>
            <FileJson className="mr-2 h-4 w-4" aria-hidden />
            {t("exportJson")}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportBadge}>
            <ImageDown className="mr-2 h-4 w-4" aria-hidden />
            {t("exportBadge")}
          </Button>
        </div>
      </Container>
    </div>
  );
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function buildFileName(analysis: RepoAnalysis, ext: "json" | "png"): string {
  const base = analysis.repoName.replace(/[^\w.-]+/g, "-").toLowerCase();
  const suffix =
    analysis.prs.length === 1 ? `-pr-${analysis.prs[0].number}` : "";
  return `${base}${suffix}-pr-analyzer.${ext}`;
}

async function renderBadgeBlob(analysis: RepoAnalysis): Promise<Blob | null> {
  const WIDTH = 600;
  const HEIGHT = 300;
  const DPR =
    typeof window !== "undefined" && window.devicePixelRatio
      ? Math.min(window.devicePixelRatio, 2)
      : 1;

  // Same dot-matrix face as the UI digits; falls back to Inter if it fails to load.
  const ledFamily =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--font-doto")
      .trim() || "Inter";
  try {
    await Promise.all([
      document.fonts.load(`900 96px ${ledFamily}`),
      document.fonts.load(`900 22px ${ledFamily}`),
    ]);
  } catch {
    // Canvas still draws with the fallback face.
  }

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * DPR;
  canvas.height = HEIGHT * DPR;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(DPR, DPR);

  // Pool results board: dark board, LED digits, water lanes
  ctx.fillStyle = "#06153A";
  drawRoundedRect(ctx, 0, 0, WIDTH, HEIGHT, 20);
  ctx.fill();

  ctx.fillStyle = "#FFC21A";
  ctx.font = "700 14px Inter, system-ui, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText("PR ANALYZER", 32, 30);

  const isSinglePR = analysis.prs.length === 1;
  const title = isSinglePR
    ? `PR #${analysis.prs[0].number}`
    : analysis.repoName;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 28px Inter, system-ui, sans-serif";
  ctx.fillText(truncate(ctx, title, WIDTH - 64), 32, 56);

  const score = Math.round(analysis.totalScore);
  ctx.fillStyle = "#FFC21A";
  ctx.font = `900 96px ${ledFamily}, Inter, system-ui, sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`${score}`, 32, 200);
  const bigWidth = ctx.measureText(`${score}`).width;

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "600 26px Inter, system-ui, sans-serif";
  ctx.fillText("/ 100", 32 + bigWidth + 10, 200);

  const dims: Array<{ label: string; value: number }> = [
    { label: "Impact", value: Math.round(analysis.scores.impact) },
    { label: "AI Leverage", value: Math.round(analysis.scores.aiLeverage) },
    { label: "Quality", value: Math.round(analysis.scores.quality) },
  ];

  // Three lanes on the right
  const laneX = 330;
  const laneW = 238;
  let laneY = 108;
  for (const dim of dims) {
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    drawRoundedRect(ctx, laneX, laneY, laneW, 44, 8);
    ctx.fill();
    ctx.fillStyle = "rgba(18,181,229,0.75)";
    drawRoundedRect(ctx, laneX, laneY, Math.max(16, (laneW * dim.value) / 100), 44, 8);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 14px Inter, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(dim.label, laneX + 12, laneY + 22);

    ctx.fillStyle = "#FFC21A";
    ctx.font = `900 22px ${ledFamily}, Inter, system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(`${dim.value}`, laneX + laneW - 12, laneY + 22);
    ctx.textAlign = "left";

    laneY += 54;
  }

  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "500 12px Inter, system-ui, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Impact · AI-Leverage · Quality", 32, HEIGHT - 28);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncate(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

