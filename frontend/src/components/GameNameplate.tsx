import {
  GamePictogram,
  type GamePictogramSource,
} from "@/components/GamePictogram";
import "@/components/GameNameplate.css";

type GameNameplateProps = {
  name: string;
  pictogram: GamePictogramSource;
};

export function GameNameplate({ name, pictogram }: GameNameplateProps) {
  return (
    <span className="game-nameplate">
      <span className="game-nameplate__pictogram">
        <GamePictogram source={pictogram} />
      </span>
      <h3 className="game-nameplate__name">{name}</h3>
    </span>
  );
}
