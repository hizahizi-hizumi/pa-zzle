import type { Ref } from "react";

import {
  GamePictogram,
  type GamePictogramSource,
} from "@/components/GamePictogram";
import "@/components/GameNameplate.css";

type GameNameplateProps = {
  name: string;
  pictogram: GamePictogramSource;
  size: "framed" | "heading";
  inset?: "regular" | "none";
  /** 画面の題名でない所では、置く所の見出しの段に合わせる。 */
  headingLevel?: "h1" | "h3";
  headingRef?: Ref<HTMLHeadingElement>;
  isCarriedBetweenScreens?: boolean;
};

export function GameNameplate({
  name,
  pictogram,
  size,
  inset = "regular",
  headingLevel: Heading = "h1",
  headingRef,
  isCarriedBetweenScreens = false,
}: GameNameplateProps) {
  return (
    <span
      className="game-nameplate"
      data-size={size}
      data-inset={inset}
      data-screen-shared={isCarriedBetweenScreens ? "nameplate" : undefined}
    >
      <span className="game-nameplate__pictogram">
        <GamePictogram source={pictogram} />
      </span>
      {size === "heading" ? (
        <Heading
          ref={headingRef}
          tabIndex={headingRef === undefined ? undefined : -1}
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
