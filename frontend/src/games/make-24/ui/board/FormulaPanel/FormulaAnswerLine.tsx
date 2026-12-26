import { playPartStyles } from "@/components/play-part-styles";
import {
  FORMULA_PANEL_WIDTH,
  formulaPanelGeometry,
} from "@/games/make-24/ui/board/formula-layout";

/** 式と答えを分ける線。 */
export function FormulaAnswerLine() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full"
      viewBox={`0 0 ${FORMULA_PANEL_WIDTH} ${formulaPanelGeometry.height}`}
    >
      <path
        d={`M0 ${formulaPanelGeometry.line}H${FORMULA_PANEL_WIDTH}`}
        className={playPartStyles.strongRule}
      />
    </svg>
  );
}
