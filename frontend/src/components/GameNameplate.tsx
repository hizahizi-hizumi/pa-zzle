import type { Ref } from "react";
import { GamePictogram } from "@/components/GamePictogram";
import "@/components/GameNameplate.css";

type GameNameplateProps = {
  name: string;
  svg: string;
  size: "gallery" | "heading";
  shared?: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
};

export function GameNameplate({
  name,
  svg,
  size,
  shared,
  titleRef,
}: GameNameplateProps) {
  const Plate = size === "heading" ? "div" : "span";
  return (
    <Plate
      className="game-nameplate"
      data-size={size}
      data-screen-shared={shared ? "nameplate" : undefined}
    >
      <span className="game-nameplate__art">
        <GamePictogram svg={svg} variant="painted" />
      </span>
      {size === "heading" ? (
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="game-nameplate__name outline-none"
        >
          {name}
        </h1>
      ) : (
        <span className="game-nameplate__name">{name}</span>
      )}
    </Plate>
  );
}
