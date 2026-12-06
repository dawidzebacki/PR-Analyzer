import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { AnalysisWaitHint } from "./AnalysisWaitHint";

const meta = {
  title: "Landing/AnalysisWaitHint",
  component: AnalysisWaitHint,
  parameters: {
    layout: "centered",
  },
} satisfies Meta<typeof AnalysisWaitHint>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OnDarkBackground: Story = {
  args: { className: "text-white/70" },
  parameters: { backgrounds: { default: "navy", values: [{ name: "navy", value: "var(--color-navy)" }] } },
};
