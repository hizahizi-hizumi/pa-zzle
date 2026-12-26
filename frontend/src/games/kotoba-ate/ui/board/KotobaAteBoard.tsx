import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import type { KotobaAteOperation } from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import type {
  KotobaAteDraft,
  KotobaAteSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  type KotobaAteMarkedWord,
  listKotobaAteUnlocatedKana,
} from "@/games/kotoba-ate/puzzle/rules";
import { BoardStatus } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/BoardStatus";
import { ClearedWord } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/ClearedWord";
import { CurrentWord } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/CurrentWord";
import { PreviousWords } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/PreviousWords";
import { UnlocatedKanaList } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/UnlocatedKanaList";
import { kanaChangeStyle } from "@/games/kotoba-ate/ui/board/kana-change-motion";
import { listUnlocatedKanaViews } from "@/games/kotoba-ate/ui/board/list-unlocated-kana-views";
import {
  type KotobaAteWordReveal,
  listRevealedKotobaAteWords,
} from "@/games/kotoba-ate/ui/board/use-word-reveal";
import { listKotobaAteWordSlotViews } from "@/games/kotoba-ate/ui/board/word-slot-view";
import { MOTION_EASING, playRejectionShake } from "@/lib/motion";

export type KotobaAteBoardFigure = {
  /** 前の言葉を、この数まで縮めずに並べられる高さを取る。 */
  rowCapacity?: number;
  /** 前の言葉がこの数まで増えても、今の言葉を動かさない。渡さなければ、最後の回に入力している間の数とする。 */
  reservedRowCount?: number;
  spotlighting?: boolean;
  /** お知らせの欄。`guesses-left` は残りの回数を見せる「決定」が無い図で代わりに見せ、`unseen` は何も見せないので場所も取らない。 */
  status?: "guesses-left" | "unseen";
  /** 今の言葉は、前の言葉のいちばん下の次の行として渡す。 */
  renderKanaOverlay?: (rowIndex: number, kanaIndex: number) => ReactNode;
  /** 場所の決まらない文字のうち、まだ今の言葉に置いていないものに重ねる。 */
  renderUnlocatedKanaOverlay?: (kana: KotobaAteKana) => ReactNode;
};

type KotobaAteBoardProps = {
  /** 始めから開いている文字。言葉の長さの分だけ場所を持つ。 */
  openedKana: KotobaAteSlots;
  markedWords: readonly KotobaAteMarkedWord[];
  reveal: KotobaAteWordReveal;
  draft: KotobaAteDraft;
  pendingRomaji: string;
  interactionDisabled: boolean;
  operation: KotobaAteOperation | null;
  notice: string | null;
  clearedAnswerSpelling: string | null;
  onPressSlot: (index: number) => void;
  onPressUnlocatedKana: (kana: KotobaAteKana) => void;
  figure?: KotobaAteBoardFigure;
};

const PLAY_ROW_CAPACITY = 4;

// 盤面の中の長さは、幅 345 の盤面での値で書き、置いた枠の大きさに合わせて `--unit` で伸び縮みさせる。
const BOARD_WIDTH = 345;
const CURRENT_WORD_HEIGHT = 71;
const CURRENT_WORD_GAP_ABOVE = 6;
const CURRENT_WORD_GAP_BELOW = 8;
const UNLOCATED_KANA_HEIGHT = 40;
const STATUS_HEIGHT = 30;
/** お知らせの欄が、上の余りより広く取る高さ。 */
const STATUS_EXTRA_HEIGHT = 18;
const CURRENT_WORD_SURROUNDINGS_HEIGHT =
  CURRENT_WORD_GAP_ABOVE + CURRENT_WORD_GAP_BELOW + UNLOCATED_KANA_HEIGHT;
/** 前の言葉のほかに要る高さ。 */
const BOARD_BASE_HEIGHT =
  CURRENT_WORD_HEIGHT + CURRENT_WORD_SURROUNDINGS_HEIGHT + STATUS_HEIGHT;
const MIN_NOTE_HEIGHT = 36;
const MAX_NOTE_HEIGHT = 42;

const REJECTION_SHAKE_MS = 240;
const rejectionShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-4px)", offset: 0.25 },
  { transform: "translateX(4px)", offset: 0.75 },
  { transform: "translateX(0)" },
];

function getBoardStyle(
  wordLength: number,
  rowCount: number,
  rowCapacity: number,
  reservedRowCount: number,
  statusUnseen: boolean,
): CSSProperties {
  return {
    ...kanaChangeStyle,
    ...getTutorialSpotlightAreaColorStyle("var(--play-ground-color)"),
    "--word-length": wordLength,
    "--unit": `min(100cqw / ${BOARD_WIDTH}, 100cqh / ${BOARD_BASE_HEIGHT + MIN_NOTE_HEIGHT * rowCapacity})`,
    "--cleared-size": "min(23cqw, 26cqh)",
    "--cell": `min(var(--cleared-size), 100cqw / ${wordLength})`,
    "--word-height": "calc(var(--cell) * 1.12)",
    "--status-height": statusUnseen ? "0px" : `${STATUS_HEIGHT}px`,
    "--status-extra-height": statusUnseen ? "0px" : `${STATUS_EXTRA_HEIGHT}px`,
    // 幅の狭い図でも、前の言葉の返事を読み分けられる大きさより縮めない。
    "--max-note-height": `max(var(--unit) * ${MAX_NOTE_HEIGHT}, 2.25rem)`,
    "--notes-room": `calc(100cqh - var(--word-height) - var(--unit) * ${CURRENT_WORD_SURROUNDINGS_HEIGHT})`,
    // 前の言葉が増えても今の言葉が動かないよう、入力中に並びうる数だけの高さを始めから空けておく。
    "--notes-height": `min(var(--max-note-height) * ${reservedRowCount}, var(--notes-room) - var(--status-height))`,
    // 空けた高さに入りきらない言葉は、盤面の上の余りまで使って並べる。右上の押した跡に掛からないよう `--notes-top-clearance` だけ上を空ける。
    "--notes-top-room": `min((var(--notes-room) - var(--notes-height) - var(--status-extra-height)) / 2, var(--notes-room) - var(--notes-height) - var(--status-height))`,
    "--note-height": `min((var(--notes-height) + var(--notes-top-room) - var(--notes-top-clearance, 0px)) / ${Math.max(rowCount, rowCapacity)}, var(--max-note-height))`,
  } as CSSProperties;
}

/** 置いた枠（`container-type: size`）の大きさに合わせて、前の言葉・今の言葉・場所の決まらない文字を上から並べる。 */
export function KotobaAteBoard({
  openedKana,
  markedWords,
  reveal,
  draft,
  pendingRomaji,
  interactionDisabled,
  operation,
  notice,
  clearedAnswerSpelling,
  onPressSlot,
  onPressUnlocatedKana,
  figure,
}: KotobaAteBoardProps) {
  const cleared = clearedAnswerSpelling !== null;
  const wordRef = useRef<HTMLDivElement>(null);
  const rejectedId = operation?.type === "rejected" ? operation.id : null;
  // 開き直したプレイから戻した知らせでは、言葉を揺らし直さない。
  const shakenIdRef = useRef(rejectedId);

  useLayoutEffect(() => {
    if (rejectedId !== null && shakenIdRef.current !== rejectedId) {
      playRejectionShake(wordRef.current, rejectionShakeKeyframes, {
        durationMs: REJECTION_SHAKE_MS,
        easing: MOTION_EASING.standard,
      });
    }
    shakenIdRef.current = rejectedId;
  }, [rejectedId]);

  return (
    <div
      role="group"
      aria-label="盤面"
      style={getBoardStyle(
        openedKana.length,
        markedWords.length,
        figure?.rowCapacity ?? PLAY_ROW_CAPACITY,
        figure?.reservedRowCount ?? KOTOBA_ATE_GUESS_LIMIT - 1,
        figure?.status === "unseen",
      )}
      {...(figure?.spotlighting && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
      })}
      className="flex size-full flex-col items-center rounded-md font-ui"
    >
      {/* 下の余りと分け合い、言葉のまとまりを上下のまん中に置く。 */}
      <div className="flex-1" />
      <PreviousWords
        markedWords={markedWords}
        reveal={reveal}
        cleared={cleared}
        renderKanaOverlay={figure?.renderKanaOverlay}
      />
      {cleared ? (
        <ClearedWord
          word={markedWords.at(-1)?.word ?? ""}
          spelling={clearedAnswerSpelling}
        />
      ) : (
        <CurrentWord
          ref={wordRef}
          slotViews={listKotobaAteWordSlotViews({
            openedKana,
            markedWords,
            reveal,
            draft,
            pendingRomaji,
            acceptsInput: !interactionDisabled,
          })}
          disabled={interactionDisabled}
          operation={operation}
          onPressSlot={onPressSlot}
          renderSlotOverlay={(index) =>
            figure?.renderKanaOverlay?.(markedWords.length, index)
          }
        />
      )}
      <UnlocatedKanaList
        kanaViews={listUnlocatedKanaViews(
          listKotobaAteUnlocatedKana(
            listRevealedKotobaAteWords(markedWords, reveal),
            openedKana,
          ),
          draft.placed,
        )}
        disabled={interactionDisabled}
        cleared={cleared}
        onPress={onPressUnlocatedKana}
        renderKanaOverlay={figure?.renderUnlocatedKanaOverlay}
      />
      <BoardStatus
        guessesLeft={KOTOBA_ATE_GUESS_LIMIT - markedWords.length}
        showsGuessesLeft={figure?.status === "guesses-left"}
        notice={notice}
        noticeId={operation?.id ?? null}
        cleared={cleared}
      />
    </div>
  );
}
