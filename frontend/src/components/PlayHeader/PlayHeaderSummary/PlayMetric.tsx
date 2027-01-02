import { PlayAttention } from "@/components/PlayAttention";

type PlayMetricProps = {
  label: string;
  value: string;
  /** 値のすぐ後に付ける。`reservedDigits` の幅には含めない。 */
  unit?: string;
  /** 値がこの桁数に満たなくても、この桁数分の幅を取る。桁が増えたときに周りを動かさないため。 */
  reservedDigits?: number;
  /** 変わるたびに、値へ目を向けさせる動きを1度付ける。 */
  attentionId?: number;
};

export function PlayMetric({
  label,
  value,
  unit,
  reservedDigits,
  attentionId,
}: PlayMetricProps) {
  return (
    <span className="flex items-baseline gap-1 whitespace-nowrap">
      <span>{label}</span>
      <span className="flex font-ui font-medium text-foreground/80">
        <PlayAttention attentionId={attentionId}>
          {/* 等幅の数字なので、`ch`（「0」の幅）で桁の幅そのものを確保できる。 */}
          <span
            className="text-left tabular-nums"
            style={
              reservedDigits === undefined
                ? undefined
                : { minWidth: `${reservedDigits}ch` }
            }
          >
            {value}
          </span>
          {unit}
        </PlayAttention>
      </span>
    </span>
  );
}
