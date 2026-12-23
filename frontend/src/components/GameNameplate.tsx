import type { Ref } from "react";

import { GamePictogram } from "@/components/GamePictogram";
import "@/components/GameNameplate.css";

type GameNameplateProps = {
  name: string;
  pictogramSvg: string;
  size: "framed" | "heading";
  /** 画面の題名でない所では、置く所の見出しの段に合わせる。 */
  headingLevel?: "h1" | "h3";
  headingRef?: Ref<HTMLHeadingElement>;
};

export function GameNameplate({
  name,
  pictogramSvg,
  size,
  headingLevel: Heading = "h1",
  headingRef,
}: GameNameplateProps) {
  return (
    <span className="game-nameplate" data-size={size}>
      {/* ピクトグラムは濃い地に載るので、画面の配色によらず濃い地用の色で描かせる。 */}
      <span className="game-nameplate__pictogram dark">
        <GamePictogram svg={pictogramSvg} />
      </span>
      {size === "heading" ? (
        <Heading
          ref={headingRef}
          tabIndex={-1}
          className="game-nameplate__name outline-none"
        >
          {name}
        </Heading>
      ) : (
        <span className="game-nameplate__name">{name}</span>
      )}
    </span>
  );
}
