import { useLayoutEffect, useRef, useState } from "react";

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
import {
  formulaBoardSizes,
  getFormulaBoardSizeStyle,
  getFormulaBoardWidth,
} from "@/games/make-24/ui/board/formula-board-size";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import { useFormulaKeyboard } from "@/games/make-24/ui/board/use-formula-keyboard";
import { cn } from "@/lib/utils";

type TutorialBoardProps = {
  intro: TutorialStageBoardIntro;
  formula: Make24Formula;
  pendingDigits: string | null;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
  clearing: boolean;
  interactionDisabled: boolean;
  cue: FormulaCue | null;
  highlight: FormulaHighlight | null;
  onInput: (input: Make24FormulaInput) => void;
  onClearAnimationComplete: () => void;
};

const boardSizeStyle = getFormulaBoardSizeStyle(formulaBoardSizes.tutorial);
const boardWidth = getFormulaBoardWidth(formulaBoardSizes.tutorial);

const goalFormula = make24Tutorial.goal().formula;

export function TutorialBoard({
  intro: { scene, playing, onSceneEnd },
  formula,
  pendingDigits,
  operation,
  cleared,
  clearing,
  interactionDisabled,
  cue,
  highlight,
  onInput,
  onClearAnimationComplete,
}: TutorialBoardProps) {
  const keyboardAreaRef = useRef<HTMLElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [heldPlacement, setHeldPlacement] = useState<{
    width: number;
    top: number;
  } | null>(null);

  // 完成の後は下の欄が伸びて置き場所が縮むので、できた式の面を、完成した時の大きさと位置のまま見せる。
  useLayoutEffect(() => {
    const board = boardRef.current;
    const area = board?.parentElement;
    setHeldPlacement(
      cleared && board && area
        ? {
            width: board.offsetWidth,
            top:
              board.getBoundingClientRect().top -
              area.getBoundingClientRect().top,
          }
        : null,
    );
  }, [cleared]);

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
      className="size-full pb-6 [container-type:size]"
    >
      <div
        className={cn(
          "mx-auto flex min-h-full flex-col",
          heldPlacement === null && "justify-center",
        )}
        style={
          heldPlacement === null
            ? {
                ...boardSizeStyle,
                width: boardWidth,
                paddingTop: formulaBoardSizes.tutorial.headroom,
              }
            : {
                ...boardSizeStyle,
                width: `min(100cqw, ${heldPlacement.width}px)`,
                paddingTop: heldPlacement.top,
              }
        }
      >
        <div ref={boardRef}>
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
                clearing={!showsGoal && clearing}
                interactionDisabled={inputDisabled}
                cue={showsGoal ? null : cue}
                highlight={showsGoal ? null : highlight}
                onInput={onInput}
                onClearAnimationComplete={onClearAnimationComplete}
              />
            )}
          </TutorialCrossFadeIntroScene>
        </div>
      </div>
    </div>
  );
}
