import { type ReactNode } from 'react';
export interface RangeBubbleProps {
    min: number;
    max: number;
    step: number;
    value: number;
    label: string;
    disabled?: boolean;
    onInput: (value: number) => void;
    onCommit: (value: number) => void;
    children: ReactNode;
}
export declare function RangeBubble(props: RangeBubbleProps): ReactNode;
//# sourceMappingURL=RangeBubble.d.ts.map