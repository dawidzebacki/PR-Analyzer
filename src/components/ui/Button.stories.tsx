import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Button } from "./Button";

const meta = {
  title: "UI/Button",
  component: Button,
  argTypes: {
    variant: {
      control: "select",
      options: ["primary", "secondary", "ghost", "accent"],
    },
    size: {
      control: "select",
      options: ["sm", "md", "lg"],
    },
  },
  args: {
    children: "Button",
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {
  args: {
    variant: "primary",
  },
};

export const Secondary: Story = {
  args: {
    variant: "secondary",
  },
};

export const Accent: Story = {
  args: {
    variant: "accent",
  },
  decorators: [
    (Story) => (
      <div className="bg-pool p-8">
        <Story />
      </div>
    ),
  ],
};

export const Ghost: Story = {
  args: {
    variant: "ghost",
  },
};

export const Small: Story = {
  args: {
    size: "sm",
  },
};

export const Large: Story = {
  args: {
    size: "lg",
    children: "Get Started",
  },
};

export const Loading: Story = {
  args: {
    loading: true,
    children: "Analyzing...",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};
