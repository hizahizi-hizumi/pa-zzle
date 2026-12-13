import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import {
  getTsumeShogiExampleCaptionLineId,
  type TsumeShogiExampleCaptionLine,
} from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog/TouchableExample/example-caption";

type ExampleCaptionProps = {
  line: TsumeShogiExampleCaptionLine | null;
  layers: readonly TsumeShogiExampleCaptionLine[];
};

function renderLine(line: TsumeShogiExampleCaptionLine) {
  switch (line.type) {
    case "legend":
      return (
        <HowToPlayMarkLegend
          labels={line.labels}
          shownMarks={line.shownMarks}
        />
      );
    case "verdict":
      return (
        <HowToPlayVerdict
          verdict={line.allowed ? "allowed" : "disallowed"}
          labels={line.labels}
          reason={line.reason ?? undefined}
          ruleReason={line.ruleReason ?? undefined}
        />
      );
    case "text":
      return <span className="whitespace-nowrap">{line.text}</span>;
  }
}

export function ExampleCaption({ line, layers }: ExampleCaptionProps) {
  const shownId =
    line === null ? null : getTsumeShogiExampleCaptionLineId(line);
  const candidates =
    line === null ||
    layers.some((layer) => getTsumeShogiExampleCaptionLineId(layer) === shownId)
      ? layers
      : [...layers, line];
  return (
    <HowToPlayCaptionLayers
      layers={candidates.map((candidate) => {
        const id = getTsumeShogiExampleCaptionLineId(candidate);
        const current = id === shownId ? line : null;
        return {
          id,
          shown: current !== null,
          content: renderLine(current ?? candidate),
        };
      })}
    />
  );
}
