import {
  GamePictogram,
  type GamePictogramSource,
} from "@/components/GamePictogram";
import "@/components/GamePictogramPlate.css";

type GamePictogramPlateProps = {
  source: GamePictogramSource;
};

/** 大きさは置く側が決める。 */
export function GamePictogramPlate({ source }: GamePictogramPlateProps) {
  return (
    <span className="game-pictogram-plate">
      <GamePictogram source={source} />
    </span>
  );
}
