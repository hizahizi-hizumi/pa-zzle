import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { HitofudePuzzleBlockedMove } from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import type { HitofudePuzzleBoard as HitofudePuzzleBoardState } from "@/games/hitofude-puzzle/puzzle/board";
import type { HitofudePuzzleTraceStep } from "@/games/hitofude-puzzle/puzzle/transitions";
import { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleBoard";
import type { HitofudePuzzleExampleCandidate } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/example-board";
import {
  getHitofudePuzzleFigureCellBoxStyle,
  getHitofudePuzzleFigureSide,
  hitofudePuzzleFigureCellClassNames,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayBoardProps = {
  board: HitofudePuzzleBoardState;
  path: readonly number[];
  isDeadEnd: boolean;
  solved: boolean;
  clearing: boolean;
  blockedMove: HitofudePuzzleBlockedMove | null;
  hintedCell: number | null;
  candidates?: readonly HitofudePuzzleExampleCandidate[];
  remainingCells?: readonly number[];
  blockedMarkCell?: number | null;
  // 非表示にする右の列はすべて穴であることが前提。
  visibleColumns?: number;
  onBeginStroke: (cell: number) => void;
  onTraceStroke: (step: HitofudePuzzleTraceStep) => void;
  onEndStroke: () => void;
  onClearAnimationComplete: () => void;
};

const sceneAttributes = getPlaySceneAttributes(hitofudePuzzleGroundDesign);

// 狭幅で中央の×が手がかりの指と重ならないよう、指の最小14pxと印の腕・線幅から2pxの間隔を取る式を使う。
const markSide =
  "min(calc(var(--hitofude-figure-cell) * 0.38), calc(var(--hitofude-figure-cell) * 1.76 - 53px))";

const centerMarkStyle: CSSProperties = {
  top: "50%",
  left: "50%",
  width: markSide,
  height: markSide,
  transform: "translate(-50%, -50%)",
};

/**
 * 道が通ったマスの印の置き場所。マスの中央には始点の印があるので、印で隠さないよう左上の角に寄せる。
 * 右下の角の手がかりの指とは反対の角なので、指にも触れない。
 */
const cornerMarkStyle: CSSProperties = {
  top: "calc(var(--hitofude-figure-cell) * 0.06)",
  left: "calc(var(--hitofude-figure-cell) * 0.06)",
  width: "calc(var(--hitofude-figure-cell) * 0.26)",
  height: "calc(var(--hitofude-figure-cell) * 0.26)",
};

const remainingMarkStyle: CSSProperties = {
  width: "calc(var(--hitofude-figure-cell) * 0.2)",
  height: "calc(var(--hitofude-figure-cell) * 0.2)",
};

export function HowToPlayBoard({
  board,
  path,
  isDeadEnd,
  solved,
  clearing,
  blockedMove,
  hintedCell,
  candidates = [],
  remainingCells = [],
  blockedMarkCell = null,
  visibleColumns = board.size,
  onBeginStroke,
  onTraceStroke,
  onEndStroke,
  onClearAnimationComplete,
}: HowToPlayBoardProps) {
  const side = getHitofudePuzzleFigureSide(board.size);
  const cropped = visibleColumns < board.size;
  return (
    <div
      {...sceneAttributes}
      className={cn(
        "relative shrink-0",
        hitofudePuzzleFigureCellClassNames.example,
      )}
      style={{
        ...sceneAttributes.style,
        width: getHitofudePuzzleFigureSide(visibleColumns),
        height: side,
        // フォーカスの枠は盤面の縁の外にも描かれるため、その分を切り落とさない。
        clipPath: cropped ? "inset(-4px)" : undefined,
      }}
    >
      <div
        className="absolute top-0 left-0"
        style={{ width: side, height: side }}
      >
        <HitofudePuzzleBoard
          board={board}
          path={path}
          isDeadEnd={isDeadEnd}
          blockedMove={blockedMove}
          solved={solved}
          clearing={clearing}
          interactionDisabled={solved}
          visibleColumns={visibleColumns}
          touchScrollLock="stroke-start"
          onBeginStroke={onBeginStroke}
          onTraceStroke={onTraceStroke}
          onEndStroke={onEndStroke}
          onClearAnimationComplete={onClearAnimationComplete}
        />
        {candidates
          .filter(({ cell }) => cell !== blockedMarkCell)
          .map(({ cell, rejection }) => (
            <span
              key={cell}
              aria-hidden="true"
              data-candidate-cell={cell}
              data-candidate-verdict={
                rejection === null ? "allowed" : "disallowed"
              }
              className="pointer-events-none absolute"
              style={getHitofudePuzzleFigureCellBoxStyle(board.size, cell)}
            >
              <span
                data-candidate-mark=""
                className="absolute flex"
                style={path.includes(cell) ? cornerMarkStyle : centerMarkStyle}
              >
                <HowToPlayVerdictMark
                  verdict={rejection === null ? "allowed" : "disallowed"}
                  placement="board-halo"
                />
              </span>
            </span>
          ))}
        {remainingCells.map((cell) => (
          <span
            key={cell}
            aria-hidden="true"
            data-remaining-cell={cell}
            className="pointer-events-none absolute flex items-center justify-center"
            style={getHitofudePuzzleFigureCellBoxStyle(board.size, cell)}
          >
            <span
              className="rounded-full bg-muted-foreground"
              style={remainingMarkStyle}
            />
          </span>
        ))}
        {hintedCell === null ? null : (
          <span
            aria-hidden="true"
            data-hinted-cell={hintedCell}
            className="pointer-events-none absolute"
            style={getHitofudePuzzleFigureCellBoxStyle(board.size, hintedCell)}
          >
            {path.includes(hintedCell) && (
              // 手がかりの黒い破線が濃い墨に沈まないよう、破線の下に白い線を敷く。
              <span className="absolute inset-[calc(10%-1px)] rounded-[22%] border-3 border-white" />
            )}
            <HowToPlayPressHint
              ground="light"
              frame="inside"
              outline="rounded"
              pointer="inside-corner"
            />
          </span>
        )}
      </div>
    </div>
  );
}
