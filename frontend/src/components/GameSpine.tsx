import type { CSSProperties, Ref } from "react";
import {
  GamePictogram,
  type GamePictogramSource,
} from "@/components/GamePictogram";
import { GameSilhouette } from "@/components/GameSpine/GameSilhouette";
import "@/components/GameSpine.css";

type GameSpineProps = {
  name: string;
  pictogram: GamePictogramSource;
  silhouetteSvg: string;
  note?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  isCarriedBetweenScreens?: boolean;
};

export function GameSpine({
  name,
  pictogram,
  silhouetteSvg,
  note,
  headingRef,
  isCarriedBetweenScreens = false,
}: GameSpineProps) {
  return (
    <span
      className="game-spine"
      style={
        {
          "--game-color": pictogram.groundDesign.lineColor,
        } as CSSProperties
      }
      data-screen-shared={isCarriedBetweenScreens ? "spine" : undefined}
    >
      <span className="game-spine__pictogram">
        <GamePictogram source={pictogram} />
      </span>
      {headingRef === undefined ? (
        <span className="game-spine__name">{name}</span>
      ) : (
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="game-spine__name outline-none"
        >
          {name}
        </h1>
      )}
      {note !== undefined && <span className="game-spine__note">{note}</span>}
      <GameSilhouette
        svg={silhouetteSvg}
        isCarriedBetweenScreens={isCarriedBetweenScreens}
      />
    </span>
  );
}
