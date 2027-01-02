import { useRef } from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import type { TutorialStageBoardIntro } from "@/components/TutorialOverlay";
import { wadoKaichinGuideDictionary } from "@/games/wado-kaichin/problem/guide-examples";
import {
  addKanaToWadoKaichinDraft,
  changeKanaFormInWadoKaichinDraft,
  eraseWadoKaichinDraft,
  getWadoKaichinDraftReading,
  typeRomajiInWadoKaichinDraft,
  type WadoKaichinReadingDraft,
} from "@/games/wado-kaichin/puzzle/reading-draft";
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
  cue: ReadingCue | null;
  onEditDraft: (
    edit: (draft: WadoKaichinReadingDraft) => WadoKaichinReadingDraft,
  ) => void;
  onChooseKanji: (kanji: string) => void;
};

const goalState = wadoKaichinTutorial.goal();

export function TutorialBoard({
  intro: { scene, playing, onSceneEnd },
  boardState,
  interactionDisabled,
  cue,
  onEditDraft,
  onChooseKanji,
}: TutorialBoardProps) {
  const keyboardAreaRef = useRef<HTMLElement>(null);
  const candidatesRef = useRef<HTMLDivElement>(null);
  // 導入の間は盤面を押せない。キーは盤面の外で受けるので、同じ条件で止める。
  const inputDisabled = interactionDisabled || scene !== null;

  function erase() {
    onEditDraft(eraseWadoKaichinDraft);
  }

  useReadingKeyboard({
    areaRef: keyboardAreaRef,
    candidatesRef,
    disabled: inputDisabled,
    onTypeRomaji: (letter) =>
      onEditDraft((draft) => typeRomajiInWadoKaichinDraft(draft, letter)),
    onErase: erase,
  });

  function renderCoin(state: WadoKaichinTutorialBoardState) {
    return (
      <div className="flex size-full items-center justify-center [container-type:size]">
        <div className="size-[min(100cqw,100cqh)]">
          <WadoKaichinCoin
            surroundings={state.surroundings}
            center={state.center}
            matchedPlaces={listWadoKaichinTutorialMatchedPlaces(state)}
          />
        </div>
      </div>
    );
  }

  function renderBoard(state: WadoKaichinTutorialBoardState) {
    return (
      <div className="flex size-full flex-col gap-2 lg:landscape:flex-row lg:landscape:items-center lg:landscape:justify-center lg:landscape:gap-10">
        <div className="min-h-0 flex-1 lg:landscape:h-full lg:landscape:max-w-120">
          {renderCoin(state)}
        </div>
        <div className="mx-auto w-full max-w-md shrink-0 lg:landscape:mx-0 lg:landscape:w-[40vw]">
          <ReadingPanel
            compact
            draft={state.draft}
            candidates={wadoKaichinGuideDictionary.listKanjiByReading(
              getWadoKaichinDraftReading(state.draft),
            )}
            placedKanji={state.center}
            disabled={inputDisabled}
            cue={cue}
            candidatesRef={candidatesRef}
            onPressKana={(kana) =>
              onEditDraft((draft) => addKanaToWadoKaichinDraft(draft, kana))
            }
            onChangeKanaForm={() =>
              onEditDraft(changeKanaFormInWadoKaichinDraft)
            }
            onErase={erase}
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
          showsGoal ? renderCoin(goalState) : renderBoard(boardState)
        }
      </TutorialCrossFadeIntroScene>
    </div>
  );
}
