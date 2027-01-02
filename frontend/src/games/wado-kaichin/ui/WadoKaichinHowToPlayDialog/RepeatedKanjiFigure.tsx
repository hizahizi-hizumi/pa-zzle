import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { WADO_KAICHIN_MISMATCHED_KANJI_LABEL } from "@/games/wado-kaichin/ui/score-vocabulary";
import { repeatedKanjiFigure } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { FigureCoin } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/FigureCoin";

const {
  surroundings,
  presses: [[firstKanji, otherKanji], [repeatedKanji]],
} = repeatedKanjiFigure;

/** 合わなかった漢字を入れ直しても、1個のまま数えること。 */
export function RepeatedKanjiFigure() {
  return (
    <HowToPlayFlowFigures
      figures={[
        {
          frames: [null, otherKanji, repeatedKanji],
          steps: [
            `「${firstKanji}」/「${otherKanji}」/を押す`,
            `また/「${repeatedKanji}」/を押す`,
          ],
          caption: `「${firstKanji}」と/「${otherKanji}」`,
          count: {
            label: WADO_KAICHIN_MISMATCHED_KANJI_LABEL,
            value: `${new Set(repeatedKanjiFigure.presses.flat()).size}個`,
          },
        },
      ]}
      renderFrame={(center) => (
        <FigureCoin surroundings={surroundings} center={center} size="flow" />
      )}
    />
  );
}
