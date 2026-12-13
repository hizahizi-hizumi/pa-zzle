import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";

type DiagonalMarkProps = {
  from: "top-left" | "top-right";
};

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
