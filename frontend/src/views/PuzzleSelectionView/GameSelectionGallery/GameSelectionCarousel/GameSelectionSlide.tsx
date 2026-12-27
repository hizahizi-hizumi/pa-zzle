import { type CSSProperties, memo } from "react";
import { Link } from "react-router";
import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import { playPlayStartSound } from "@/components/app-decision-sound";
import { GameNameplate } from "@/components/GameNameplate";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { Badge } from "@/components/ui/badge";
import { type DifficultyLevel, getDifficultyLabel } from "@/games/difficulty";
import { findFramedSheetOffsetPx } from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel/framed-sheet-pictures";
import {
  FramedSheetCanvas,
  finishFramedSheetPaints,
} from "@/views/PuzzleSelectionView/GameSelectionGallery/GameSelectionCarousel/GameSelectionSlide/FramedSheetCanvas";
import type { GameSelectionSheetPreview } from "@/views/PuzzleSelectionView/GameSelectionGallery/game-selection-sheet-preview";

type GameSelectionSlideProps = {
  name: string;
  pictogram: GamePictogramSource;
  to: GameHomePath;
  isUnreleased: boolean;
  physicalIndex: number;
  position: number;
  count: number;
  active: boolean;
  selected: boolean;
  resting: boolean;
  furnished: boolean;
  continuation: { difficulty: DifficultyLevel; attemptedCount: number } | null;
  continuationId: string;
  sheetPreview?: GameSelectionSheetPreview;
  sheetPictureUrl?: string;
  onChoose: (physicalIndex: number) => void;
  onOpen: () => void;
};

function scrollPaperToFirstRow(
  paper: HTMLElement | null,
  preview: GameSelectionSheetPreview | undefined,
): void {
  if (paper === null) return;
  if (preview === undefined) {
    delete paper.dataset.sheetKey;
    return;
  }
  const key = `${preview.columnCount}:${preview.rowCount}:${preview.firstRow}`;
  // 同じ絵の描画し直しで、利用者が送った位置を上書きしないようにする。
  if (paper.dataset.sheetKey === key) return;
  paper.dataset.sheetKey = key;
  const { width, height } = paper.getBoundingClientRect();
  paper.scrollTop = findFramedSheetOffsetPx(preview, width, height);
}

function placePictureInSheet({
  firstRow,
  rowCount,
}: GameSelectionSheetPreview): CSSProperties {
  return {
    inset: "auto",
    left: 0,
    top: `${(firstRow / rowCount) * 100}%`,
    height: "auto",
  };
}

function GameSelectionSlideContent({
  name,
  pictogram,
  to,
  isUnreleased,
  physicalIndex,
  position,
  count,
  active,
  selected,
  resting,
  furnished,
  continuation,
  continuationId,
  sheetPreview,
  sheetPictureUrl,
  onChoose,
  onOpen,
}: GameSelectionSlideProps) {
  const wholeSheet = resting ? sheetPreview : undefined;
  return (
    <Link
      to={to}
      className="game-selection__slide"
      data-selected={selected}
      data-screen-content={active ? undefined : ""}
      aria-label={`${name}${active ? "を開く" : "を選択"}`}
      aria-describedby={active && continuation ? continuationId : undefined}
      tabIndex={active ? 0 : -1}
      draggable={false}
      onClick={(event) => {
        // 位置を移した直後は、見えている複製がまだ中央の扱いになっていないことがあるので、選んでいる姿の複製はどれを押しても開く。
        if (selected) {
          playPlayStartSound();
          onOpen();
          finishFramedSheetPaints();
          return;
        }
        event.preventDefault();
        onChoose(physicalIndex);
      }}
    >
      {furnished && (
        <>
          <span
            className="game-selection__figure"
            data-screen-frame={active ? "" : undefined}
            data-screen-shared={active ? "frame" : undefined}
          >
            <span
              className="game-selection__mount"
              style={
                sheetPreview &&
                ({
                  "--sheet-columns": sheetPreview.columnCount,
                  "--sheet-rows": sheetPreview.rowCount,
                } as CSSProperties)
              }
            >
              <span className="game-selection__window">
                <span
                  className="game-selection__paper"
                  data-resting={wholeSheet !== undefined}
                  // 送れる要素は、何もしないとブラウザが Tab の止まり先にする。
                  tabIndex={-1}
                  ref={(paper) => scrollPaperToFirstRow(paper, wholeSheet)}
                >
                  <span
                    className="game-selection__sheet"
                    data-pending={
                      sheetPreview !== undefined &&
                      !wholeSheet &&
                      !sheetPictureUrl
                    }
                    data-screen-shared={
                      active && wholeSheet ? "surface" : undefined
                    }
                    data-sheet-columns={wholeSheet?.columnCount}
                    data-sheet-last-openable-row={wholeSheet?.lastOpenableRow}
                    data-sheet-game-id={wholeSheet?.gameId}
                    data-sheet-difficulty={wholeSheet?.difficulty}
                    data-sheet-problem-count={wholeSheet?.problemCount}
                  >
                    {/* 全体の絵は止まってから裏で描くので、できるまでは、通り過ぎる間に見せていた絵を同じ所に敷いておく。 */}
                    {sheetPictureUrl && (
                      <img
                        className="game-selection__view"
                        src={sheetPictureUrl}
                        alt=""
                        decoding="sync"
                        draggable={false}
                        style={wholeSheet && placePictureInSheet(wholeSheet)}
                      />
                    )}
                    {wholeSheet && <FramedSheetCanvas preview={wholeSheet} />}
                  </span>
                </span>
              </span>
            </span>
            <span className="game-selection__rail" data-frame-rail="">
              <GameNameplate
                name={name}
                pictogram={pictogram}
                size="framed"
                isCarriedBetweenScreens={active}
              />
            </span>
          </span>
          <span className="game-selection__details">
            <span
              className="game-selection__position"
              aria-hidden="true"
              data-screen-content=""
            >
              <span>{String(position).padStart(2, "0")}</span>
              <span>/</span>
              <span>{String(count).padStart(2, "0")}</span>
            </span>
            <span className="game-selection__meta" data-screen-content="">
              {isUnreleased && <Badge variant="outline">未公開</Badge>}
              {continuation && (
                <Badge
                  id={active ? continuationId : undefined}
                  variant="outline"
                >
                  {getDifficultyLabel(continuation.difficulty)}
                  {continuation.attemptedCount > 0 &&
                    ` ・ 挑戦中 ${continuation.attemptedCount}問`}
                </Badge>
              )}
            </span>
          </span>
        </>
      )}
    </Link>
  );
}

// 周の数だけ複製が並ぶので、選択が移るたびに全部を描き直さないよう、変わったスライドだけを描き直す。
export const GameSelectionSlide = memo(GameSelectionSlideContent);
