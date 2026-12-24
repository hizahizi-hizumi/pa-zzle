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
import { kotobaAteSceneColorClassName } from "@/games/kotoba-ate/ui/scene-colors";
import { MOTION_EASING, playRejectionShake } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type KotobaAteBoardFigure = {
  /** 前の言葉を、この数まで縮めずに並べられる高さを取る。 */
  rowCapacity?: number;
  spotlighting?: boolean;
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

const PLAY_ROW_CAPACITY = 5;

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
): CSSProperties {
  return {
    ...kanaChangeStyle,
    ...getTutorialSpotlightAreaColorStyle("var(--kotoba-ground)"),
    "--word-length": wordLength,
    "--cleared-size": "min(23cqw, 26cqh)",
    "--cell": `min(var(--cleared-size), 100cqw / ${wordLength})`,
    "--word-height": "calc(var(--cell) * 1.12)",
    "--status-height": "clamp(1.75rem, 8cqh, 2.125rem)",
    "--unlocated-height": "min(13cqh, 3.75rem)",
    "--note-height": `min((100cqh - var(--word-height) - var(--status-height) - var(--unlocated-height)) / ${Math.max(rowCount, rowCapacity)}, 2.875rem, var(--cell) * 0.7)`,
  } as CSSProperties;
}

/** 置いた枠（`container-type: size`）の大きさに合わせて、前の言葉と今の言葉を下から積む。 */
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
      )}
      {...(figure?.spotlighting && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
      })}
      className={cn(
        kotobaAteSceneColorClassName,
        "flex size-full flex-col items-center justify-end rounded-md font-sans",
      )}
    >
      <PreviousWords
        markedWords={markedWords}
        reveal={reveal}
        cleared={cleared}
        renderKanaOverlay={figure?.renderKanaOverlay}
      />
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
      <BoardStatus
        guessesLeft={KOTOBA_ATE_GUESS_LIMIT - markedWords.length}
        notice={notice}
        noticeId={operation?.id ?? null}
        cleared={cleared}
      />
    </div>
  );
}
