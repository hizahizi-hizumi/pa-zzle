import type { ReactNode } from "react";

import { useRuleSwap } from "@/components/use-rule-swap";
import { cn } from "@/lib/utils";

type Inset = { x: number; y: number };

const noInset: Inset = { x: 0, y: 0 };

type RuleSwapProps<Value> = {
  /** これが変わったときだけ、境目を通して替える。 */
  swapKey: string;
  value: Value;
  /** 境目を通す範囲を、縁からどれだけ内側に狭めるか（一辺に対する比）。小さい字では、字の上を通る時間を長くする。 */
  getInset?: (value: Value) => Inset;
  className?: string;
  children: (value: Value) => ReactNode;
};

const SEAM_OVERLAP_PX = 1;

/** `relative` な親の中に重ねて描き、中身が替わるときに境目を1回通す。 */
export function RuleSwap<Value>({
  swapKey,
  value,
  getInset = () => noInset,
  className,
  children,
}: RuleSwapProps<Value>) {
  const { leaving, leavingRef, enteringRef } = useRuleSwap<
    Value,
    HTMLSpanElement
  >({
    swapKey,
    value,
    seamOverlap: SEAM_OVERLAP_PX,
    getBox(element, before, after) {
      const { offsetWidth, offsetHeight } = element as HTMLElement;
      const [from, to] = [getInset(before), getInset(after)];
      const x = offsetWidth * Math.min(from.x, to.x);
      const y = offsetHeight * Math.min(from.y, to.y);
      return {
        left: x,
        top: y,
        width: offsetWidth - x * 2,
        height: offsetHeight - y * 2,
      };
    },
  });
  const layerClassName = cn("absolute inset-0", className);

  return (
    <>
      {leaving !== null && (
        <span ref={leavingRef} aria-hidden="true" className={layerClassName}>
          {children(leaving.value)}
        </span>
      )}
      <span ref={enteringRef} className={layerClassName}>
        {children(value)}
      </span>
    </>
  );
}
