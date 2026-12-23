import { GamePictogram } from "@/components/GamePictogram";
import "@/components/GamePictogramPlate.css";

type GamePictogramPlateProps = {
  svg: string;
};

/** 名前を添えられない所でゲームを示す、銘板の絵だけの板。大きさは置く側が決める。 */
export function GamePictogramPlate({ svg }: GamePictogramPlateProps) {
  return (
    // ピクトグラムは濃い地に載るので、画面の配色によらず濃い地用の色で描かせる。
    <span className="game-pictogram-plate dark">
      <GamePictogram svg={svg} />
    </span>
  );
}
