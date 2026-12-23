import type { TutorialCueSwipeDirection } from "@/components/TutorialCue";

/** チュートリアルが、マスに重ねて見せる印。 */
export type LineConnectCellCue =
  /** つなぎ終えた線が通ったこと。 */
  | { cell: number; kind: "connected"; id: number }
  | {
      cell: number;
      kind: "mark";
      recallId: number | null;
      /** 押すしぐさの指を添えるか。`swipe` なら、なぞる向きへ動かす。 */
      pointer: "none" | "tap" | { swipe: TutorialCueSwipeDirection };
    };
