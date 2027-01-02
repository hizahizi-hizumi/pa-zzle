import { type ComponentProps, type ReactNode, useRef, useState } from "react";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { useReportHowToPlayExampleChange } from "@/components/HowToPlayExamplePanel";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { WadoKaichinOperation } from "@/games/wado-kaichin/play/use-wado-kaichin-play";
import { getWadoKaichinDraftReading } from "@/games/wado-kaichin/puzzle/reading-draft";
import { listWadoKaichinMatchedPlaces } from "@/games/wado-kaichin/puzzle/rules";
import { WadoKaichinCoin } from "@/games/wado-kaichin/ui/board/WadoKaichinCoin";
import { ReadingPanel } from "@/games/wado-kaichin/ui/reading/ReadingPanel";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { useWadoKaichinSoundEffects } from "@/games/wado-kaichin/ui/use-wado-kaichin-sound-effects";
import {
  createExampleState,
  findExampleHint,
  isExampleChanged,
  listMadeWords,
  performExampleStep,
  selectExampleRow,
  type WadoKaichinExampleState,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-board";
import type {
  WadoKaichinExampleStep,
  WadoKaichinHowToPlayExample,
} from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { useExampleDictionary } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/use-example-dictionary";
import { wadoKaichinGroundDesign } from "@/games/wado-kaichin/ui/wado-kaichin-ground-design";

type TouchableExampleProps = {
  example: WadoKaichinHowToPlayExample;
  /** `words` は、できている熟語。真ん中が空いている間は null。 */
  renderCaption?: (words: readonly string[] | null) => ReactNode;
};

// 文字と漢字を指で隠さない置き方にする。
const faceHint = {
  frame: "edge",
  outline: "square",
  pointer: "outside-corner",
} as const;
const roundButtonHint = { ...faceHint, outline: "round" } as const;

const pressHintPlacements = {
  kana: faceHint,
  kanji: faceHint,
  "change-form": roundButtonHint,
  erase: roundButtonHint,
} as const satisfies Record<
  WadoKaichinExampleStep["type"],
  ComponentProps<typeof HowToPlayPressHint>
>;

function createCue(hint: WadoKaichinExampleStep | null): ReadingCue | null {
  return (
    hint && {
      target: hint,
      content: <HowToPlayPressHint {...pressHintPlacements[hint.type]} />,
    }
  );
}

export function TouchableExample({
  example,
  renderCaption,
}: TouchableExampleProps) {
  const [state, setState] = useState(() => createExampleState(example));
  const [operation, setOperation] = useState<WadoKaichinOperation | null>(null);
  const nextOperationIdRef = useRef(0);
  const reportChange = useReportHowToPlayExampleChange();
  const { dictionary, status } = useExampleDictionary();
  // 例は解き終える問題ではないので、4つそろえてもクリアの音は鳴らさない。
  useWadoKaichinSoundEffects(operation, "playing");
  const { session, draft } = state;
  const { surroundings } = session.problem;
  const { center } = session.puzzleState;
  const cleared = session.status === "cleared";

  function change(next: WadoKaichinExampleState): void {
    setState(next);
    reportChange(isExampleChanged(example, next));
  }

  function perform(step: WadoKaichinExampleStep): void {
    const performed = performExampleStep(example, state, step, dictionary);
    if (performed === state) {
      return;
    }
    change(performed);
    if (performed.session !== session) {
      setOperation({
        id: nextOperationIdRef.current++,
        madeWordCount: listMadeWords(
          surroundings,
          performed.session.puzzleState.center,
          dictionary,
        ).length,
      });
    }
  }

  return (
    <HowToPlayExample
      figure={
        <div
          {...getPlaySceneAttributes(wadoKaichinGroundDesign)}
          className="flex w-[min(100cqw,20.5rem)] flex-col items-center gap-play-groups"
        >
          {example.surroundings === null ? null : (
            // 硬貨は押す物ではないので、触れた指で画面を送れるように、触れたことを後ろへ通す。
            <div className="pointer-events-none size-52">
              <WadoKaichinCoin
                surroundings={surroundings}
                center={center}
                matchedPlaces={listWadoKaichinMatchedPlaces(
                  surroundings,
                  center,
                  dictionary,
                )}
                clearing={cleared}
              />
            </div>
          )}
          <ReadingPanel
            compact={example.input === "candidates"}
            candidateRows={example.candidateRows}
            draft={draft}
            candidates={dictionary.listKanjiByReading(
              getWadoKaichinDraftReading(draft),
            )}
            // 代わりの一覧でも、手がかりのとおりに打つ読みの漢字は分かる。
            lookupStatus={state.followedStepCount === null ? status : "ready"}
            placedKanji={center}
            disabled={cleared}
            ended={cleared}
            cue={createCue(findExampleHint(example, state))}
            keysShown={example.input === "keys"}
            pressTiming="release"
            rowSelection={{
              selectedRowIndex: state.selectedRowIndex,
              onSelectRow: (rowIndex) =>
                change(selectExampleRow(state, rowIndex)),
            }}
            onPressKana={(kana) => perform({ type: "kana", kana })}
            onChangeKanaForm={() => perform({ type: "change-form" })}
            onErase={() => perform({ type: "erase" })}
            onChooseKanji={(kanji) => perform({ type: "kanji", kanji })}
          />
        </div>
      }
      caption={renderCaption?.(
        center === null
          ? null
          : listMadeWords(surroundings, center, dictionary),
      )}
    />
  );
}
