import {
  type CSSProperties,
  type ReactNode,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteMarkedWord,
} from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import {
  BOARD_FRAME_WIDTH,
  boardFrameStyle,
  FLAP_ASPECT_RATIO,
  getBoardFrameHeight,
} from "@/games/kotoba-ate/ui/board/board-frame";
import type { KotobaAteBoardNotice } from "@/games/kotoba-ate/ui/board/board-notice";
import { AnswerSpellingPlate } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/AnswerSpellingPlate";
import { KotobaAteWordRow } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteWordRow";
import {
  liftRejectedFlaps,
  listRejectedFlaps,
} from "@/games/kotoba-ate/ui/board/lift-rejected-flaps";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

export type KotobaAteBoardFigure = {
  firstRowIndex: number;
  rowCount: number;
  flapHeight: string;
  showsNotice: boolean;
  spotlighting?: boolean;
  renderFlapOverlay?: (rowIndex: number, kanaIndex: number) => ReactNode;
};

type KotobaAteBoardProps = {
  markedWords: readonly KotobaAteMarkedWord[];
  latestWordRevealed: boolean;
  draft: string;
  pendingRomaji: string;
  interactionDisabled: boolean;
  operation: KotobaAteOperation | null;
  notice: KotobaAteBoardNotice | null;
  clearedAnswerSpelling: string | null;
  figure?: KotobaAteBoardFigure;
};

const rowCount = KOTOBA_ATE_GUESS_LIMIT + 1;

const playFlapHeight = `min(var(--flap-height-limit), (100cqh - ${getBoardFrameHeight(rowCount, true)}) / ${rowCount})`;

function getBoardStyle(figure: KotobaAteBoardFigure | undefined) {
  return {
    ...boardFrameStyle,
    "--flap-height": figure?.flapHeight ?? playFlapHeight,
    // 横に並べた盤面では、幅が狭いときも板を横長に保つ。
    "--flap-height-in-shape": `calc((100cqw - ${BOARD_FRAME_WIDTH}) / ${KOTOBA_ATE_WORD_LENGTH * FLAP_ASPECT_RATIO})`,
    "--flap-width": `min(var(--flap-height) * ${FLAP_ASPECT_RATIO}, (100cqw - ${BOARD_FRAME_WIDTH}) / ${KOTOBA_ATE_WORD_LENGTH})`,
  } as CSSProperties;
}

const rowIndexes = Array.from({ length: rowCount }, (_, index) => index);

function getRowName(rowIndex: number): string {
  return rowIndex === 0 ? "最初の言葉" : `${rowIndex}回目`;
}

function describeLatestWord(
  markedWords: readonly KotobaAteMarkedWord[],
): string {
  const latest = markedWords.at(-1);
  if (latest === undefined || markedWords.length === 1) {
    return "";
  }
  return [
    getRowName(markedWords.length - 1),
    ...Array.from(latest.word, (kana, index) =>
      describeKotobaAteKana(kana, latest.marks[index]),
    ),
  ].join("。");
}

export function KotobaAteBoard({
  markedWords,
  latestWordRevealed,
  draft,
  pendingRomaji,
  interactionDisabled,
  operation,
  notice,
  clearedAnswerSpelling,
  figure,
}: KotobaAteBoardProps) {
  const firstRowIndex = figure?.firstRowIndex ?? 0;
  const shownRowCount = figure?.rowCount ?? rowCount;
  const rowRefs = useRef<(HTMLElement | null)[]>([]);
  const rejectedId = operation?.type === "rejected" ? operation.id : null;
  // 開き直したプレイから戻した知らせでは、板を動かし直さない。
  const liftedIdRef = useRef(rejectedId);

  const lift = useEffectEvent(function liftForRejection() {
    if (operation?.type === "rejected") {
      liftRejectedFlaps(
        rowRefs.current,
        listRejectedFlaps(
          operation.reason,
          draft,
          markedWords,
          KOTOBA_ATE_WORD_LENGTH,
        ),
        operation.reason,
      );
    }
  });

  useLayoutEffect(() => {
    if (rejectedId !== null && liftedIdRef.current !== rejectedId) {
      lift();
    }
    liftedIdRef.current = rejectedId;
  }, [rejectedId]);

  return (
    <div
      role="group"
      aria-label="盤面"
      style={getBoardStyle(figure)}
      {...(figure?.spotlighting && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
      })}
      className={cn(
        "flex w-fit flex-col gap-(--flap-gap) rounded-md bg-[#17191c] p-(--board-padding) [--flap-height-limit:3.25rem] [--word-width:calc(var(--board-columns)*(var(--flap-width)+var(--flap-gap))-var(--flap-gap))]",
        figure === undefined &&
          "sm:landscape:[--flap-height-limit:var(--flap-height-in-shape)]",
      )}
    >
      <div className="relative flex flex-col gap-(--flap-gap)">
        {rowIndexes
          .slice(firstRowIndex, firstRowIndex + shownRowCount)
          .map((rowIndex) => {
            const markedWord = markedWords[rowIndex];
            const isInputRow =
              !interactionDisabled && rowIndex === markedWords.length;
            return (
              <div
                key={rowIndex}
                className="flex items-center gap-(--flap-gap)"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-(--label-width) text-center font-sans text-[0.75rem] tabular-nums",
                    figure === undefined && "lg:landscape:text-[0.875rem]",
                    isInputRow ? "text-[#f4f1e8]" : "text-[#9aa0a8]",
                  )}
                >
                  {rowIndex === 0 ? "" : `${rowIndex}回`}
                </span>
                <KotobaAteWordRow
                  ref={(row) => {
                    rowRefs.current[rowIndex] = row;
                  }}
                  name={getRowName(rowIndex)}
                  word={markedWord?.word ?? (isInputRow ? draft : "")}
                  marks={markedWord?.marks}
                  pendingRomaji={isInputRow ? pendingRomaji : ""}
                  acceptsInput={isInputRow}
                  renderOverlay={(kanaIndex) =>
                    figure?.renderFlapOverlay?.(rowIndex, kanaIndex)
                  }
                  isAnswer={
                    clearedAnswerSpelling !== null &&
                    rowIndex === markedWords.length - 1
                  }
                />
                <span className="w-(--label-width)" />
              </div>
            );
          })}
        {clearedAnswerSpelling === null ? null : (
          <AnswerSpellingPlate
            spelling={clearedAnswerSpelling}
            answerRowIndex={markedWords.length - 1 - firstRowIndex}
            boardRowCount={shownRowCount}
          />
        )}
      </div>
      <p
        role="status"
        aria-label="お知らせ"
        className={cn(
          "flex h-(--notice-height) items-center justify-center whitespace-nowrap font-bold font-sans text-[#f4f1e8] text-[0.9375rem] leading-none",
          figure === undefined && "lg:landscape:text-[1.125rem]",
          figure?.showsNotice === false && "sr-only",
        )}
      >
        {notice ? (
          <span
            className={cn(notice.conveyedByMotion && "motion-safe:sr-only")}
          >
            {notice.text}
          </span>
        ) : (
          <span className="sr-only">
            {latestWordRevealed ? describeLatestWord(markedWords) : ""}
          </span>
        )}
      </p>
    </div>
  );
}
