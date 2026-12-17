// The Desktop module loader supplies these components at runtime.
declare module '@deepseek-ai/dsh-client-ui-primitives/client' {
  import type { ComponentPropsWithRef, ComponentType, ReactElement, ReactNode } from 'react';

  export const Button: ComponentType<
    ComponentPropsWithRef<'button'> & {
      variant?: 'primary' | 'ghost' | 'outline';
      size?: 'sm' | 'md';
    }
  >;
  export function SegmentedControl<Value extends string>(props: {
    id: string;
    value: Value;
    options: readonly { value: Value; label: string }[];
    onChange: (next: Value) => void;
    label: string;
  }): ReactNode;
  export const StateDot: ComponentType<{ state: 'ongoing' }>;
  export const ConnectionIndicator: ComponentType<{
    state: 'disconnected' | 'connecting' | 'recovered' | undefined;
    disconnectedLabel: string;
    connectingLabel: string;
    recoveredLabel: string;
    reconnectActionLabel: string;
    restartActionLabel: string;
    onReconnect: () => void;
  }>;
  export const Tooltip: ComponentType<{
    label: string;
    side?: 'top' | 'right' | 'bottom' | 'left';
    delayMs?: number;
    disabled?: boolean;
    children: ReactElement;
  }>;
  type Icon = ComponentType<{ size?: number }>;
  export const IconChevronDownOutlineRegular: Icon;
  export const IconGaugeOutlineMedium: Icon;
  export const IconWarningOutlineRegular: Icon;
}
