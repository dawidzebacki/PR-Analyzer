import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PoolRace } from "./PoolRace";

const meta = {
  title: "Landing/PoolRace",
  component: PoolRace,
  parameters: {
    layout: "fullscreen",
  },
  decorators: [
    (Story) => (
      <div className="relative h-[420px] bg-pool">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PoolRace>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
