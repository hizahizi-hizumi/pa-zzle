import { playPartStyles } from "@/components/play-part-styles";

type LightsOffGridLinesProps = { size: number };

export function LightsOffGridLines({ size }: LightsOffGridLinesProps) {
  const lines = Array.from(
    { length: size + 1 },
    (_, line) => `M${line} 0V${size}M0 ${line}H${size}`,
  ).join("");
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <path d={lines} className={playPartStyles.rule} />
    </svg>
  );
}
