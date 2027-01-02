import { type ReactNode, useRef } from "react";
import type { KanaRowSelection } from "@/components/kana-key-layout";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import type { TutorialStageBoardIntro } from "@/components/TutorialOverlay";
import { useWideScreen } from "@/components/wide-screen";
import type { Kana } from "@/games/kana";
import type { WadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import { getWadoKaichinDraftReading } from "@/games/wado-kaichin/puzzle/reading-draft";
import {
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import type { WadoKaichinTutorialBoardState } from "@/games/wado-kaichin/tutorial/tutorial";
import { WadoKaichinCoin } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin";
import { ReadingPanel } from "@/games/wado-kaichin/ui/reading/ReadingPanel";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { useReadingKeyboard } from "@/games/wado-kaichin/ui/reading/use-reading-keyboard";
import { useCompletedCoinMotion } from "@/games/wado-kaichin/ui/WadoKaichinTutorial/use-completed-coin-motion";
import { cn } from "@/lib/utils";

/**
 * 始めに見せる硬貨の大きさ。「はじめる」を押すと一言の欄が縮むので、広がった高さに合わせて大きくならないよう、
 * 欄が出ている間の残りの高さ（画面から上部と欄を除いた分）までにする。
 */
const goalCoinClassName = "size-[min(100cqw,100cqh,calc(100svh-23.5rem))]";

/**
 * 解く間の高さ。手を離すと一言の下に「ヒント」のボタンが増えて欄が伸びるので、硬貨とキーが動かないよう、
 * 始めからその分を空けておく（画面から上部と、いちばん高い欄を除いた分までにする）。
 */
const solvingAreaClassName =
  "h-[min(100%,calc(100svh-21rem-env(safe-area-inset-top)-env(safe-area-inset-bottom)))] w-full";

type TutorialBoardProps = {
  intro: TutorialStageBoardIntro;
  goalState: WadoKaichinTutorialBoardState;
  boardState: WadoKaichinTutorialBoardState;
  dictionary: WadoKaichinDictionary;
  interactionDisabled: boolean;
  clearing: boolean;
  /** 完成を見せ終えて、振り返りを出しているか。 */
  completed: boolean;
  onClearAnimationComplete: () => void;
  cue: ReadingCue | null;
  /** 手順の漢字を入れた直後に、真ん中の漢字へ重ねる合図。 */
  acknowledgement: ReactNode;
  rowSelection: KanaRowSelection;
  onPressKana: (kana: Kana) => void;
  onTypeRomaji: (letter: string) => void;
  onChangeKanaForm: () => void;
  onEraseKana: () => void;
  onChooseKanji: (kanji: string) => void;
};

export function TutorialBoard({
  intro: { scene, playing, onSceneEnd },
  goalState,
  boardState,
  dictionary,
  interactionDisabled,
  clearing,
  completed,
  onClearAnimationComplete,
  cue,
  acknowledgement,
  rowSelection,
  onPressKana,
  onTypeRomaji,
  onChangeKanaForm,
  onEraseKana,
  onChooseKanji,
}: TutorialBoardProps) {
  const wide = useWideScreen();
  const coinRef = useRef<HTMLDivElement>(null);
  const keyboardAreaRef = useRef<HTMLElement>(null);
  const candidatesRef = useRef<HTMLDivElement>(null);
  // 導入の間は盤面を押せない。キーは盤面の外で受けるので、同じ条件で止める。
  const inputDisabled = interactionDisabled || scene !== null;

  useCompletedCoinMotion(coinRef, completed);
  useReadingKeyboard({
    areaRef: keyboardAreaRef,
    candidatesRef,
    disabled: inputDisabled,
    onTypeRomaji,
    onErase: onEraseKana,
  });

  function listMatchedPlaces({
    surroundings,
    puzzleState,
  }: WadoKaichinTutorialBoardState) {
    return listWadoKaichinMatchedPlaces(
      surroundings,
      puzzleState.center,
      dictionary,
    );
  }

  function renderGoal() {
    return (
      <div className="flex size-full items-start justify-center [container-type:size]">
        <div className={goalCoinClassName}>
          <WadoKaichinCoin
            surroundings={goalState.surroundings}
            center={goalState.puzzleState.center}
            matchedPlaces={listMatchedPlaces(goalState)}
          />
        </div>
      </div>
    );
  }

  function renderCoin(state: WadoKaichinTutorialBoardState, clears: boolean) {
    return (
      <div className="flex size-full items-center justify-center [container-type:size]">
        <div ref={coinRef} className="size-[min(100cqw,100cqh)]">
          <WadoKaichinCoin
            surroundings={state.surroundings}
            center={state.puzzleState.center}
            matchedPlaces={listMatchedPlaces(state)}
            centerOverlay={acknowledgement}
            clearing={clears}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        </div>
      </div>
    );
  }

  function renderPanel(
    state: WadoKaichinTutorialBoardState,
    beside?: ReactNode,
  ) {
    return (
      <ReadingPanel
        beside={beside}
        candidateRows={1}
        draft={state.draft}
        candidates={dictionary.listKanjiByReading(
          getWadoKaichinDraftReading(state.draft),
        )}
        placedKanji={state.puzzleState.center}
        disabled={inputDisabled}
        ended={isWadoKaichinSolved(listMatchedPlaces(state))}
        cue={cue}
        rowSelection={rowSelection}
        candidatesRef={candidatesRef}
        onPressKana={onPressKana}
        onChangeKanaForm={onChangeKanaForm}
        onErase={onEraseKana}
        onChooseKanji={onChooseKanji}
      />
    );
  }

  function renderBoard(state: WadoKaichinTutorialBoardState) {
    if (completed && !wide) {
      // 振り返りで残りの高さが減るので、使い終えたキーをしまい、完成した硬貨を大きく見せる。
      return renderCoin(state, false);
    }
    return wide ? (
      <div
        className={cn(
          solvingAreaClassName,
          "flex items-center justify-center gap-10",
        )}
      >
        <div className="h-full max-w-120 flex-1">
          {renderCoin(state, clearing)}
        </div>
        <div className="w-[40vw] max-w-md shrink-0">{renderPanel(state)}</div>
      </div>
    ) : (
      // 一言の欄で高さが減っても硬貨を大きく見せるため、読みの欄を硬貨の右に置く。
      <div className={cn(solvingAreaClassName, "mx-auto max-w-md")}>
        {renderPanel(
          state,
          <div className="aspect-square h-full max-w-[60%]">
            {renderCoin(state, clearing)}
          </div>,
        )}
      </div>
    );
  }

  return (
    <div
      ref={(element) => {
        keyboardAreaRef.current =
          element?.closest<HTMLElement>("[role=dialog]") ?? null;
      }}
      className="size-full py-2"
    >
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={playing}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) => (showsGoal ? renderGoal() : renderBoard(boardState))}
      </TutorialCrossFadeIntroScene>
    </div>
  );
}
