import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import exampleReport from "@/data/exampleReport.json";
import { repoAnalysisSchema } from "@/schemas";
import { ExampleBanner } from "./ExampleBanner";

const meta = {
  title: "Dashboard/ExampleBanner",
  component: ExampleBanner,
  parameters: {
    layout: "padded",
  },
  args: {
    analysis: repoAnalysisSchema.parse(exampleReport),
  },
} satisfies Meta<typeof ExampleBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
