import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FailedPRs } from "./FailedPRs";

const meta = {
  title: "Dashboard/FailedPRs",
  component: FailedPRs,
  parameters: {
    layout: "padded",
  },
  args: {
    repoUrl: "https://github.com/vercel/next.js",
    failedPRs: [
      { number: 42, title: "feat: add streaming SSR support", author: "octocat", reason: "invalid_response" },
    ],
  },
} satisfies Meta<typeof FailedPRs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SingleFailure: Story = {};

export const AllReasons: Story = {
  args: {
    failedPRs: (["invalid_response", "rate_limit", "too_large", "refusal", "timeout", "error"] as const).map(
      (reason, index) => ({ number: 100 + index, title: `fix: example ${index + 1}`, author: "octocat", reason }),
    ),
  },
};
