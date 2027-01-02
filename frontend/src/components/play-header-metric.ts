export type PlayHeaderMetric =
  | {
      type: "count";
      label: string;
      count: number;
      /** 渡すと、数のすぐ後に付ける。 */
      unit?: string;
      reservedDigits?: number;
    }
  | { type: "problem-fact"; text: string }
  | { type: "elapsed-time"; elapsedMs: number };
