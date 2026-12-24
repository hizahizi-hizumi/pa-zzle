import { useRef } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import type { TutorialStageBoardIntro } from "@/components/TutorialOverlay";
import { MAKE_24_DISPLAY_NAME } from "@/games/make-24/display-name";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import {
  make24Tutorial,
  make24TutorialNumbers,
} from "@/games/make-24/tutorial/tutorial";
import { FormulaBoard } from "@/games/make-24/ui/board/FormulaBoard";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import { useFormulaKeyboard } from "@/games/make-24/ui/board/use-formula-keyboard";

type TutorialBoardProps = {
  intro: TutorialStageBoardIntro;
  formula: Make24Formula;
  pendingDigits: string | null;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
  interactionDisabled: boolean;
  cue: FormulaCue | null;
  highlight: FormulaHighlight | null;
  onInput: (input: Make24FormulaInput) => void;
};

const goalFormula = make24Tutorial.goal().formula;

export function TutorialBoard({
  intro: { scene, playing, onSceneEnd },
  formula,
  pendingDigits,
  operation,
  cleared,
  interactionDisabled,
  cue,
  highlight,
  onInput,
}: TutorialBoardProps) {
  const keyboardAreaRef = useRef<HTMLElement>(null);
  // 導入の間は盤面を押せない。キーは盤面の外で受けるので、同じ条件で止める。
  const inputDisabled = interactionDisabled || scene !== null;
  useFormulaKeyboard({
    areaRef: keyboardAreaRef,
    formula,
    interactionDisabled: inputDisabled,
    onInput,
  });

  return (
    <div
      ref={(element) => {
        keyboardAreaRef.current =
          element?.closest<HTMLElement>("[role=dialog]") ?? null;
      }}
      // ボタンの下に出す指が、一言に重ならない間を空ける。
      className="w-full max-w-lg pb-6"
    >
      <TutorialCrossFadeIntroScene
        scene={scene}
        playing={playing}
        onSceneEnd={onSceneEnd}
      >
        {(showsGoal) => (
          <FormulaBoard
            label={`${MAKE_24_DISPLAY_NAME}の盤面`}
            numbers={make24TutorialNumbers}
            formula={showsGoal ? goalFormula : formula}
            pendingDigits={showsGoal ? null : pendingDigits}
            operation={showsGoal ? null : operation}
            cleared={showsGoal || cleared}
            interactionDisabled={inputDisabled}
            cue={showsGoal ? null : cue}
            highlight={showsGoal ? null : highlight}
            onInput={onInput}
          />
        )}
      </TutorialCrossFadeIntroScene>
    </div>
  );
}
