import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";

type DiagonalMarkProps = {
  /** 斜めの列が始まる角。 */
  from: "top-left" | "top-right";
};

/** 斜めの合計の角に、盤の角から合計へ向かって刻む短い線。斜めの列の続きに見せ、縦の列の合計と見分ける。 */
export function DiagonalMark({ from }: DiagonalMarkProps) {
  const [startX, endX] = from === "top-left" ? [0.1, 0.3] : [0.9, 0.7];
  return (
    <svg
      aria-hidden="true"
      data-diagonal-mark=""
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
    >
      <line
        x1={startX}
        y1={0.1}
        x2={endX}
        y2={0.3}
        stroke={magicSquareTone.magicSumLabel}
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
