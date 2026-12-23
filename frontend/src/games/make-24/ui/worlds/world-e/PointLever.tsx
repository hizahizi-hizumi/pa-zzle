import type { Ref } from "react";

import {
  type Make24Operator,
  make24OperatorSymbols,
} from "@/games/make-24/puzzle/operator";
import { WorldOperatorButton } from "@/games/make-24/ui/worlds/WorldOperatorButton";
import { OperatorGlyph } from "@/games/make-24/ui/worlds/world-e/OperatorGlyph";
import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";
import {
  toYardStyle,
  type YardRect,
} from "@/games/make-24/ui/worlds/world-e/yard-layout";

type PointLeverProps = {
  operator: Make24Operator;
  rect: YardRect;
  locked: boolean;
  thrown: boolean;
  headRef: Ref<HTMLSpanElement>;
};

/** 線路わきの転てつ機。記号は、倒すおもりに書いてある。 */
export function PointLever({
  operator,
  rect,
  locked,
  thrown,
  headRef,
}: PointLeverProps) {
  const { steel, steelDim, paint, yellow, ink, shadow, ballastDark } =
    yardColors;
  return (
    <WorldOperatorButton
      operator={operator}
      className="absolute"
      style={toYardStyle(rect)}
    >
      <span
        className="absolute inset-0"
        style={{
          borderRadius: "1cqw",
          backgroundColor: locked ? steelDim : steel,
          boxShadow: `1cqw 1cqw 0 ${shadow}`,
        }}
      />
      <span
        className="absolute transition-[left] duration-100 motion-reduce:transition-none"
        style={{
          left: thrown ? "11.5cqw" : "5cqw",
          top: "5.9cqw",
          width: "6.5cqw",
          height: "2.7cqw",
          backgroundColor: locked ? ballastDark : thrown ? yellow : paint,
        }}
      />
      <span
        ref={headRef}
        className="absolute flex items-center justify-center rounded-full transition-[left] duration-100 motion-reduce:transition-none"
        style={{
          left: thrown ? "9.1cqw" : "1.4cqw",
          top: "1cqw",
          width: "12.5cqw",
          height: "12.5cqw",
          color: locked ? "#7d746d" : ink,
          backgroundColor: locked ? ballastDark : thrown ? yellow : paint,
        }}
      >
        <OperatorGlyph symbol={make24OperatorSymbols[operator]} size="6.8cqw" />
      </span>
    </WorldOperatorButton>
  );
}
