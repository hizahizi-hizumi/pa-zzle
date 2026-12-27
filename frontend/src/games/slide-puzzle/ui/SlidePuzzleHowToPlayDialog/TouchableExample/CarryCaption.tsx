import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { getSlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import {
  countSlidePuzzleExampleSlidingTiles,
  isSameSlidePuzzleBoard,
  type SlidePuzzleExampleState,
  type SlidePuzzleHintedExample,
} from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/example-board";

type CarryCaptionProps = {
  example: SlidePuzzleHintedExample;
  state: SlidePuzzleExampleState;
};

type CarryCaptionShown =
  | { kind: "predicted" | "slid"; tileCount: number }
  | { kind: "rejected" };

const rejectionLabels: HowToPlayVerdictLabels = {
  allowed: "スライドする",
  disallowed: "スライドしない",
};

export const slideRejectionReason = "空白と同じ行・列にない";

function getShown(
  example: SlidePuzzleHintedExample,
  { board, lastMove }: SlidePuzzleExampleState,
): CarryCaptionShown {
  if (lastMove?.type === "rejected") {
    return { kind: "rejected" };
  }
  const [hintTile] = example.hintTiles;
  if (lastMove === null || isSameSlidePuzzleBoard(board, example.board)) {
    return {
      kind: "predicted",
      tileCount: countSlidePuzzleExampleSlidingTiles(board, hintTile),
    };
  }
  return { kind: "slid", tileCount: lastMove.slide.movedTileIndices.length };
}

function describe(shown: CarryCaptionShown): string {
  switch (shown.kind) {
    case "predicted":
      return `${shown.tileCount}枚がスライドする`;
    case "slid":
      return `${shown.tileCount}枚がスライドした`;
    case "rejected":
      return "スライドしない";
  }
}

function listAllShown(example: SlidePuzzleHintedExample): CarryCaptionShown[] {
  const maxTileCount = getSlidePuzzleBoardSize(example.board) - 1;
  const tileCounts = Array.from(
    { length: maxTileCount },
    (_, index) => index + 1,
  );
  return [
    ...tileCounts.map((tileCount) => ({
      kind: "predicted" as const,
      tileCount,
    })),
    ...tileCounts.map((tileCount) => ({ kind: "slid" as const, tileCount })),
    { kind: "rejected" },
  ];
}

export function CarryCaption({ example, state }: CarryCaptionProps) {
  const shownWords = describe(getShown(example, state));
  return (
    <HowToPlayCaptionLayers
      layers={listAllShown(example).map((candidate) => {
        const words = describe(candidate);
        const shown = words === shownWords;
        return {
          id: words,
          shown,
          content:
            candidate.kind === "rejected" ? (
              <HowToPlayVerdict
                verdict="disallowed"
                labels={rejectionLabels}
                reason={shown ? slideRejectionReason : undefined}
              />
            ) : (
              <HowToPlayVerdictLine>{words}</HowToPlayVerdictLine>
            ),
        };
      })}
    />
  );
}
