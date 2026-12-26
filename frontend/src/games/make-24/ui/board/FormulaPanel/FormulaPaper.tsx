import { playPartStyles } from "@/components/play-part-styles";
import {
  FORMULA_PAPER_CELL,
  FORMULA_PAPER_COLUMN_COUNT,
  FORMULA_PAPER_WIDTH,
  type FormulaPaperLayout,
  formulaPaperRows,
  getFormulaPaperHeight,
} from "@/games/make-24/ui/board/formula-layout";
import { cn } from "@/lib/utils";

type FormulaPaperProps = {
  layout: FormulaPaperLayout;
};

/** 式の段と答えの段に分けた、方眼の計算用紙。 */
export function FormulaPaper({ layout }: FormulaPaperProps) {
  const height = getFormulaPaperHeight(layout);
  const { formula, answer } = formulaPaperRows[layout];
  const columnLines = Array.from(
    { length: FORMULA_PAPER_COLUMN_COUNT - 1 },
    (_, index) => `M${FORMULA_PAPER_CELL * (index + 1)} 0V${height}`,
  );
  const rowLines = Array.from(
    { length: formula + answer - 1 },
    (_, index) =>
      `M0 ${FORMULA_PAPER_CELL * (index + 1)}H${FORMULA_PAPER_WIDTH}`,
  );
  return (
    <svg
      aria-hidden="true"
      className={cn(
        "absolute inset-0 size-full rounded-lg",
        playPartStyles.board,
      )}
      viewBox={`0 0 ${FORMULA_PAPER_WIDTH} ${height}`}
    >
      <path
        d={[...columnLines, ...rowLines].join("")}
        className={playPartStyles.rule}
      />
      <path
        d={`M0 ${FORMULA_PAPER_CELL * formula}H${FORMULA_PAPER_WIDTH}`}
        className={playPartStyles.strongRule}
      />
    </svg>
  );
}
