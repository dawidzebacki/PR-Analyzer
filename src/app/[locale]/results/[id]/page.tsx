"use client";

import { use } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { useResults, ResultsError } from "@/hooks/useResults";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { RepoHeader } from "@/components/dashboard/RepoHeader";
import { TotalScore } from "@/components/dashboard/TotalScore";
import { ScoreBreakdown } from "@/components/dashboard/ScoreBreakdown";
import { PRList } from "@/components/dashboard/PRList";
import { FailedPRs } from "@/components/dashboard/FailedPRs";
import { AuthorStats } from "@/components/dashboard/AuthorStats";
import { Recommendations } from "@/components/dashboard/Recommendations";
import { ExampleBanner } from "@/components/dashboard/ExampleBanner";
import { ShareBar } from "@/components/dashboard/ShareBar";
import { ErrorState, type ErrorVariant } from "@/components/shared/ErrorState";
import { Container } from "@/components/ui/Container";
import { EXAMPLE_RESULT_ID } from "@/constants";
import { sectionContainerVariants } from "@/lib/animations";

interface ResultsPageProps {
  params: Promise<{ locale: string; id: string }>;
}

function mapErrorCodeToVariant(code: string): ErrorVariant {
  switch (code) {
    case "INVALID_URL":
      return "INVALID_URL";
    case "REPO_NOT_FOUND":
      return "REPO_NOT_FOUND";
    case "PR_NOT_FOUND":
      return "PR_NOT_FOUND";
    case "ACCESS_DENIED":
      return "REPO_PRIVATE";
    case "GITHUB_RATE_LIMIT":
      return "GITHUB_RATE_LIMIT";
    case "NO_MERGED_PRS":
      return "NO_PRS";
    case "AI_RATE_LIMIT":
      return "AI_RATE_LIMIT";
    case "AI_TOO_LARGE":
      return "AI_TOO_LARGE";
    case "AI_AUTH_ERROR":
      return "AI_AUTH_ERROR";
    case "AI_INVALID_RESPONSE":
      return "AI_INVALID_RESPONSE";
    case "NOT_FOUND":
      return "EXPIRED";
    default:
      return "ANALYSIS_FAILED";
  }
}

export default function ResultsPage({ params }: ResultsPageProps) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const sharedRepoUrl = searchParams.get("repo");
  const { data, isLoading, error } = useResults({ id });

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    const code = error instanceof ResultsError ? error.code : "INTERNAL_ERROR";
    const variant = mapErrorCodeToVariant(code);
    const homeHref = sharedRepoUrl
      ? `/?repo=${encodeURIComponent(sharedRepoUrl)}`
      : "/";

    return <ErrorState variant={variant} actionHref={homeHref} />;
  }

  if (!data) return null;

  return (
    <>
      <ShareBar analysis={data} />
      <Container className="py-12 lg:py-16">
        <motion.div
          className="space-y-10"
          variants={sectionContainerVariants}
          initial="hidden"
          animate="visible"
        >
          {id === EXAMPLE_RESULT_ID && <ExampleBanner analysis={data} />}

          <RepoHeader
            repoName={data.repoName}
            repoUrl={data.repoUrl}
            analyzedAt={data.analyzedAt}
            prCount={data.prs.length}
          />

          {data.failedPRs && (
            <FailedPRs failedPRs={data.failedPRs} repoUrl={data.repoUrl} />
          )}

          <TotalScore score={data.totalScore} scores={data.scores} prs={data.prs} />

          <ScoreBreakdown scores={data.scores} />

          <PRList prs={data.prs} repoUrl={data.repoUrl} />

          <AuthorStats
            authorStats={data.authorStats}
            prs={data.prs}
            repoAvg={data.scores}
          />

          <Recommendations recommendations={data.recommendations} />
        </motion.div>
      </Container>
    </>
  );
}
