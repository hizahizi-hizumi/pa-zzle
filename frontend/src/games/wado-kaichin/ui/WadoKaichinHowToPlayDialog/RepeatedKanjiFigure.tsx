import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { WADO_KAICHIN_MISMATCHED_KANJI_LABEL } from "@/games/wado-kaichin/ui/score-vocabulary";
import { repeatedKanjiFigure } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/example-definitions";
import { FigureCoin } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/FigureCoin";

const { surroundings, centers } = repeatedKanjiFigure;
const [firstKanji, otherKanji] = centers;

/** 合わなかった漢字を入れ直しても、1個のまま数えること。 */
export function RepeatedKanjiFigure() {
  return (
    <HowToPlayFlowFigures
      figures={[
        {
          frames: centers,
          steps: [`「${otherKanji}」/を押す`, `「${firstKanji}」/を押す`],
          caption: `「${firstKanji}」と/「${otherKanji}」`,
          count: {
            label: WADO_KAICHIN_MISMATCHED_KANJI_LABEL,
            value: `${new Set(centers).size}個`,
          },
        },
      ]}
      renderFrame={(center) => (
        <FigureCoin surroundings={surroundings} center={center} size="flow" />
      )}
    />
  );
}
