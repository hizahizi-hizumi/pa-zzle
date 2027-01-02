export type PlayHeaderMetric =
  | {
      type: "count";
      label: string;
      count: number;
      /** 渡すと、数のすぐ後に付ける。 */
      unit?: string;
      /** 変わるたびに、回数へ目を向けさせる動きを1度付ける。 */
      attentionId?: number;
      reservedDigits?: number;
    }
  | { type: "problem-fact"; text: string }
  | { type: "elapsed-time"; elapsedMs: number };
