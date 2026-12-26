import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  formulaBoardSizes,
  getFormulaBoardSizeStyle,
} from "@/games/make-24/ui/board/formula-board-size";
import { make24GroundDesign } from "@/games/make-24/ui/make-24-ground-design";

const { style: sceneStyle, ...sceneAttributes } =
  getPlaySceneAttributes(make24GroundDesign);

/** 例とゴールの盤面の色と、ボタンの高さ。 */
export const figureBoardAttributes = {
  ...sceneAttributes,
  style: {
    ...sceneStyle,
    ...getFormulaBoardSizeStyle(formulaBoardSizes.example),
  },
};

/** 例の盤面の幅。いちばん狭い画面では面の内側に収める。 */
export const exampleBoardClassName = "w-[min(20rem,calc(100vw-4rem))]";

/** ゴールの盤面の幅。高さは幅によらずほぼ同じなので、置き場所の幅いっぱいまで広げる。 */
export const goalBoardClassName = "w-[calc(min(100cqw,32rem)-2rem-2px)]";
