import { playPartStyles } from "@/components/play-part-styles";
import { useRuleSwap } from "@/components/use-rule-swap";

type ClosedCellProps = {
  row: number;
  column: number;
  closed: boolean;
};

const openCellClassName = "fill-none";

/** 空き地1マスの面。張れないと決めたときと、それを取り消したときに、境目が1回通って替わる。 */
export function ClosedCell({ row, column, closed }: ClosedCellProps) {
  const { leaving, leavingRef, enteringRef } = useRuleSwap<
    boolean,
    SVGPathElement
  >({
    swapKey: closed ? "closed" : "open",
    value: closed,
    getBox: () => ({ left: 0, top: 0, width: 1, height: 1 }),
  });
  const path = `M${column} ${row}h1v1h-1z`;

  function getClassName(shownClosed: boolean) {
    return shownClosed ? playPartStyles.relatedFace : openCellClassName;
  }

  return (
    <>
      {leaving !== null && (
        <path
          ref={leavingRef}
          d={path}
          className={getClassName(leaving.value)}
        />
      )}
      <path ref={enteringRef} d={path} className={getClassName(closed)} />
    </>
  );
}
