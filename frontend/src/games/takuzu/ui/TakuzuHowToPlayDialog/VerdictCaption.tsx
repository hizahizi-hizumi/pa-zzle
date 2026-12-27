import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { lineViolationTextClassName } from "@/games/takuzu/ui/board/violation-mark-style";
import type {
  TakuzuExampleLineTileCounts,
  TakuzuExampleVerdict,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import { RowDifferenceBar } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/RowDifferenceBar";
import { ScreenDigit } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/ScreenDigit";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";
import { cn } from "@/lib/utils";

type VerdictCaptionProps = {
  verdict: TakuzuExampleVerdict;
  labels?: HowToPlayVerdictLabels;
  reason?: string;
  tileCounts?: TakuzuExampleLineTileCounts;
  differenceLegend?: "shown" | "reserved";
};

const shapeLabels: HowToPlayVerdictLabels = {
  allowed: "できる",
  disallowed: "できない",
};

/** 地の余白を含む記号の箱を字の高さの中央に合わせるため、両者の半分の差だけベースラインから下げる。 */
const tileSymbolClassName = "size-[1.5cap] align-[-0.25cap]";

function renderDifferenceLegend(differenceLegend: "shown" | "reserved") {
  return (
    // マスの読み上げ名が「もう1行と違う」を伝えるので、凡例は読み上げない。
    <span
      aria-hidden="true"
      className={cn(
        "flex items-center gap-1.5 whitespace-nowrap",
        // 凡例が出入りしても判定を動かさないよう場所を残す。
        differenceLegend === "reserved" && "invisible",
      )}
    >
      <RowDifferenceBar placement="legend" />
      違う所
    </span>
  );
}

function renderTileCounts(tileCounts: TakuzuExampleLineTileCounts) {
  return (
    <span
      {...getPlaySceneAttributes(takuzuGroundDesign)}
      aria-hidden="true"
      className="flex items-center gap-2 whitespace-nowrap tabular-nums"
    >
      {(["a", "b"] as const).map((tile) => (
        <span key={tile}>
          <span className={cn("me-1 inline-block", tileSymbolClassName)}>
            <ScreenDigit tile={tile} given={false} />
          </span>
          <span
            className={
              tile === tileCounts.overfilledTile
                ? lineViolationTextClassName
                : "text-foreground"
            }
          >
            {tileCounts.counts[tile]}
          </span>
        </span>
      ))}
    </span>
  );
}

function renderAside(
  tileCounts: TakuzuExampleLineTileCounts | undefined,
  differenceLegend: "shown" | "reserved" | undefined,
) {
  if (tileCounts !== undefined) {
    return renderTileCounts(tileCounts);
  }
  return differenceLegend === undefined
    ? undefined
    : renderDifferenceLegend(differenceLegend);
}

export function VerdictCaption({
  verdict,
  labels = shapeLabels,
  reason,
  tileCounts,
  differenceLegend,
}: VerdictCaptionProps) {
  return (
    <HowToPlayVerdict
      verdict={verdict}
      labels={labels}
      reason={reason}
      aside={renderAside(tileCounts, differenceLegend)}
    />
  );
}
