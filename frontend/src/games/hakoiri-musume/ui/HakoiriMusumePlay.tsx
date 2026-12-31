import { X } from "lucide-react";
import { useRef } from "react";
import { GamePlayFrame } from "@/components/GamePlayFrame";
import { UndoButton } from "@/components/UndoButton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { HakoiriMusumeDifficulty } from "@/games/hakoiri-musume/difficulty";
import type {
  HakoiriMusumeResult,
  HakoiriMusumeStepNotice,
} from "@/games/hakoiri-musume/play/use-hakoiri-musume-play";
import type {
  HakoiriMusumeLayout,
  HakoiriMusumePiece,
} from "@/games/hakoiri-musume/puzzle/board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import {
  getBoxDimensions,
  getBoxExtent,
} from "@/games/hakoiri-musume/ui/board/board-geometry";
import { HakoiriMusumeBoard } from "@/games/hakoiri-musume/ui/board/HakoiriMusumeBoard";
import { useHakoiriMusumeElementHint } from "@/games/hakoiri-musume/ui/HakoiriMusumePlay/use-hakoiri-musume-element-hint";
import { hakoiriMusumeGameIdentity } from "@/games/hakoiri-musume/ui/hakoiri-musume-game-identity";
import { HakoiriMusumeResultScreen } from "@/games/hakoiri-musume/ui/result/HakoiriMusumeResultScreen";
import { useHakoiriMusumeSoundEffects } from "@/games/hakoiri-musume/ui/use-hakoiri-musume-sound-effects";
import type {
  GamePlayScreenProps,
  RestartableGamePlayScreenProps,
  UndoableGamePlayScreenProps,
} from "@/games/play";
import { cn } from "@/lib/utils";

type HakoiriMusumePlayProps = GamePlayScreenProps<
  HakoiriMusumeDifficulty,
  HakoiriMusumeResult
> &
  RestartableGamePlayScreenProps &
  UndoableGamePlayScreenProps & {
    layout: HakoiriMusumeLayout;
    pieces: readonly HakoiriMusumePiece[];
    moveCount: number;
    stepNotice: HakoiriMusumeStepNotice | null;
    onMovePiece: (
      pieceIndex: number,
      directions: readonly HakoiriMusumeDirection[],
    ) => void;
  };

export function HakoiriMusumePlay({
  difficulty,
  progress,
  elapsedMs,
  result,
  recordFeedback,
  layout,
  pieces,
  moveCount,
  stepNotice,
  canUndo,
  canRestart,
  onMovePiece,
  onUndo,
  onRestart,
  onReplay,
  onClearAnimationComplete,
  onStartNewProblem,
  onOpenGameHome,
  onBackToAppHome,
  onOpenDiagnostics,
  onOpenHowToPlay,
  renderSettingsDialog,
}: HakoiriMusumePlayProps) {
  useHakoiriMusumeSoundEffects(stepNotice, progress, layout.goals.length);
  const controlsRef = useRef<HTMLElement>(null);
  const extent = getBoxExtent(layout);
  const { rim, passage } = getBoxDimensions(layout);
  // 上下の出口の数が違う盤でも、マスを同じ大きさにする。
  const reservedHeight = layout.rows + (rim + passage) * 2;
  const elementHint = useHakoiriMusumeElementHint(layout, pieces);
  const hinted = elementHint.hint !== null;
  // 横の出口の外へ延ばした床は左右の余白に出し、出口の向きで駒の大きさを変えない。画面の端までは 0.75rem を残す。
  const boxWidth = `min(100cqw * ${extent.width / (layout.columns + rim * 2)}, 100cqw + 1.5rem)`;
  // 低い画面では、盤面を小さくしないよう、上下の余白を先に詰める。
  const reservedHeightLimit =
    "min(100cqh - var(--board-margin), max(26.5rem, 100cqh - 1.625rem), 44rem)";

  return (
    <GamePlayFrame
      progress={progress}
      result={result}
      onSkipClear={onClearAnimationComplete}
      game={hakoiriMusumeGameIdentity}
      metrics={[
        { type: "count", label: "手数", count: moveCount },
        { type: "elapsed-time", elapsedMs },
      ]}
      canRestart={canRestart}
      onRestart={onRestart}
      onReplay={onReplay}
      onStartNewProblem={onStartNewProblem}
      onOpenGameHome={onOpenGameHome}
      onBackToAppHome={onBackToAppHome}
      onOpenDiagnostics={onOpenDiagnostics}
      onOpenHowToPlay={onOpenHowToPlay}
      renderSettingsDialog={renderSettingsDialog}
      renderResultScreen={(clearedResult) => (
        <HakoiriMusumeResultScreen
          difficulty={difficulty}
          result={clearedResult}
          recordFeedback={recordFeedback}
          onReplay={onReplay}
          onStartNewProblem={onStartNewProblem}
          onOpenGameHome={onOpenGameHome}
          onOpenDiagnostics={onOpenDiagnostics}
        />
      )}
    >
      {/* 低い画面（横向きのスマホ）では、待ったの列を盤面の右へ置き、盤面に高さを譲る。縦の画面では盤面の下に置く。 */}
      <div className="flex min-h-0 flex-1 flex-col [@media(max-height:30rem)]:flex-row">
        {/* 画面端から始まるタッチはブラウザの戻る操作に取られるので、盤面の左右に余白を残す。 */}
        {/* 長い辺（縦）の上限は、ほかのゲームの盤面の長い辺と同じ 44rem にそろえる。 */}
        <main
          className={cn(
            "flex min-h-0 flex-1 items-center justify-center px-6 [container-type:size] [@media(max-height:30rem)]:[--board-margin:1rem]",
            // 案内を下に出す問題では、案内の場所を取った分だけ、上下の余白を詰める。
            hinted ? "[--board-margin:0rem]" : "[--board-margin:1rem]",
          )}
        >
          <div
            className="shrink-0"
            style={{
              width: `min(${boxWidth}, ${reservedHeightLimit} * ${extent.width / reservedHeight})`,
            }}
          >
            <HakoiriMusumeBoard
              layout={layout}
              pieces={pieces}
              clearing={progress === "clearing"}
              targetsExited={progress === "result"}
              interactionDisabled={progress !== "playing"}
              onMovePiece={onMovePiece}
              onClearAnimationComplete={onClearAnimationComplete}
              controlsRef={controlsRef}
            />
          </div>
        </main>
        <footer
          ref={controlsRef}
          className={cn(
            "flex shrink-0 flex-col items-center justify-end gap-1 px-4 pb-play-controls [@media(max-height:30rem)]:h-auto [@media(max-height:30rem)]:justify-center [@media(max-height:30rem)]:pb-0",
            hinted ? "pt-1" : "h-24.25",
            progress !== "playing" && "opacity-0",
          )}
        >
          {/* 新しい要素の案内は、盤面を隠さない所に出す。閉じても盤面が動かないよう、問題が替わるまで場所を空けておく。 */}
          {elementHint.hint && (
            <Alert
              role="note"
              className="flex w-auto items-center gap-1 bg-background/90 py-1 pr-1 pl-2 shadow-sm"
              style={{
                visibility:
                  elementHint.dismissed || progress !== "playing"
                    ? "hidden"
                    : undefined,
              }}
            >
              <AlertDescription className="text-play-meta text-foreground">
                {elementHint.hint.message}
              </AlertDescription>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="案内を閉じる"
                className="-my-1 text-muted-foreground"
                onClick={elementHint.dismiss}
              >
                <X aria-hidden />
              </Button>
            </Alert>
          )}
          <UndoButton disabled={!canUndo} onUndo={onUndo} />
        </footer>
      </div>
    </GamePlayFrame>
  );
}
