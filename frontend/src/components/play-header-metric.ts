export type PlayHeaderMetric =
  | {
      type: "count";
      label: string;
      count: number;
      reservedDigits?: number;
    }
  | { type: "problem-fact"; text: string }
  | { type: "elapsed-time"; elapsedMs: number };
