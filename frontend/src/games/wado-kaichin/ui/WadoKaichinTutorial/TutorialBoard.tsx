import { useRef } from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import type { TutorialStageBoardIntro } from "@/components/TutorialOverlay";
import type { Kana } from "@/games/kana";
import { getWadoKaichinDraftReading } from "@/games/wado-kaichin/puzzle/reading-draft";
import { isWadoKaichinSolved } from "@/games/wado-kaichin/puzzle/rules";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/tutorial/guide-examples";
import {
  listWadoKaichinTutorialMatchedPlaces,
  type WadoKaichinTutorialBoardState,
  wadoKaichinTutorial,
} from "@/games/wado-kaichin/tutorial/tutorial";
import { WadoKaichinCoin } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin";
import { ReadingPanel } from "@/games/wado-kaichin/ui/reading/ReadingPanel";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { useReadingKeyboard } from "@/games/wado-kaichin/ui/reading/use-reading-keyboard";

type TutorialBoardProps = {
  intro: TutorialStageBoardIntro;
  boardState: WadoKaichinTutorialBoardState;
  interactionDisabled: boolean;
  clearing: boolean;
  onClearAnimationComplete: () => void;
  cue: ReadingCue | null;
  onPressKana: (kana: Kana) => void;
  onTypeRomaji: (letter: string) => void;
  onChangeKanaForm: () => void;
  onEraseKana: () => void;
  onChooseKanji: (kanji: string) => void;
};

const goalState = wadoKaichinTutorial.goal();

export function TutorialBoard({
  intro: { scene, playing, onSceneEnd },
  boardState,
  interactionDisabled,
  clearing,
  onClearAnimationComplete,
  cue,
  onPressKana,
  onTypeRomaji,
  onChangeKanaForm,
  onEraseKana,
  onChooseKanji,
}: TutorialBoardProps) {
  const keyboardAreaRef = useRef<HTMLElement>(null);
  const candidatesRef = useRef<HTMLDivElement>(null);
  // 導入の間は盤面を押せない。キーは盤面の外で受けるので、同じ条件で止める。
  const inputDisabled = interactionDisabled || scene !== null;

  useReadingKeyboard({
    areaRef: keyboardAreaRef,
    candidatesRef,
    disabled: inputDisabled,
    onTypeRomaji,
    onErase: onEraseKana,
  });

  function renderCoin(state: WadoKaichinTutorialBoardState, clears: boolean) {
    return (
      <div className="flex size-full items-center justify-center [container-type:size]">
        <div className="size-[min(100cqw,100cqh)]">
          <WadoKaichinCoin
            surroundings={state.surroundings}
            center={state.puzzleState.center}
            matchedPlaces={listWadoKaichinTutorialMatchedPlaces(state)}
            clearing={clears}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        </div>
      </div>
    );
  }

  function renderBoard(state: WadoKaichinTutorialBoardState) {
    return (
      <div className="flex size-full flex-col gap-2 lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-10">
        <div className="min-h-0 flex-1 lg:landscape:h-full lg:landscape:max-w-120">
          {renderCoin(state, clearing)}
        </div>
        <div className="mx-auto w-full max-w-md shrink-0 lg:landscape:mx-0 lg:landscape:w-[40vw]">
          <ReadingPanel
            compact
            draft={state.draft}
            candidates={wadoKaichinGuideDictionary.listKanjiByReading(
              getWadoKaichinDraftReading(state.draft),
            )}
            placedKanji={state.puzzleState.center}
            disabled={inputDisabled}
            ended={isWadoKaichinSolved(
              listWadoKaichinTutorialMatchedPlaces(state),
            )}
            cue={cue}
            candidatesRef={candidatesRef}
            onPressKana={onPressKana}
            onChangeKanaForm={onChangeKanaForm}
            onErase={onEraseKana}
            onChooseKanji={onChooseKanji}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={(element) => {
        keyboardAreaRef.current =
          element?.closest<HTMLElement>("[role=dialog]") ?? null;
      }}
      className="size-full pb-2"
    >
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={playing}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) =>
          showsGoal ? renderCoin(goalState, false) : renderBoard(boardState)
        }
      </TutorialCrossFadeIntroScene>
    </div>
  );
}
