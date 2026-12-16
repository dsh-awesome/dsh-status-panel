// The Desktop module loader supplies these components at runtime.
declare module '@deepseek-ai/dsh-client-ui-primitives/client' {
  import type { ComponentType, ReactElement, ReactNode } from 'react';

  export function SegmentedControl<Value extends string>(props: {
    id: string;
    value: Value;
    options: readonly { value: Value; label: string }[];
    onChange: (next: Value) => void;
    label: string;
    className?: string;
  }): ReactNode;
  export const Tag: ComponentType<{ tone: 'quiet' | 'warning' | 'danger'; children: ReactNode }>;
  export const Tooltip: ComponentType<{
    label: string;
    side?: 'top' | 'right' | 'bottom' | 'left';
    children: ReactElement;
  }>;
  export const IconGaugeOutlineMedium: ComponentType<{ size?: number }>;
}
