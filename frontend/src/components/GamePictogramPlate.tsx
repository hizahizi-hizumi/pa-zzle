import { GamePictogram } from "@/components/GamePictogram";
import "@/components/GamePictogramPlate.css";

type GamePictogramPlateProps = {
  svg: string;
};

/** 大きさは置く側が決める。 */
export function GamePictogramPlate({ svg }: GamePictogramPlateProps) {
  return (
    <span className="game-pictogram-plate">
      <GamePictogram svg={svg} />
    </span>
  );
}
