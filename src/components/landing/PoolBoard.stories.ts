import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PoolBoard } from "./PoolBoard";

const meta = {
  title: "Landing/PoolBoard",
  component: PoolBoard,
  parameters: {
    layout: "centered",
    backgrounds: { default: "dark" },
  },
} satisfies Meta<typeof PoolBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
