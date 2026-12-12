import { cn } from "@/lib/utils";

type LightUpBulbProps = {
  /** 電球の地の色。照らし合う電球の赤を重ねるときは、同じ形を赤で描く。 */
  tone: "lit" | "violation";
  className?: string;
};

const fillByTone = {
  lit: "fill-(--gallery-bulb)",
  violation: "fill-(--gallery-violation)",
} as const satisfies Record<LightUpBulbProps["tone"], string>;

/** 展示室の天井から下がる丸い電球。口金を下に置き、ガラスの丸みに光の映り込みを描く。 */
export function LightUpBulb({ tone, className }: LightUpBulbProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("pointer-events-none", className)}
    >
      <circle cx="12" cy="10.5" r="7.5" className={fillByTone[tone]} />
      <rect
        x="8.75"
        y="17"
        width="6.5"
        height="4.5"
        rx="1.25"
        className="fill-(--gallery-pillar)"
      />
      <circle cx="9.25" cy="7.75" r="2" fill="white" opacity="0.7" />
    </svg>
  );
}
