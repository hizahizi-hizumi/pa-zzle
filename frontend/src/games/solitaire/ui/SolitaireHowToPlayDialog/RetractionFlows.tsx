import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import { PLAY_OPERATION_PHRASES } from "@/games/play-vocabulary";
import { FigureCardSizeScope } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardSizeScope";
import { FigureCardWidth } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardWidth";
import {
  retractionFlowLayout,
  retractionFlows,
  type SolitaireRetractionFlow,
} from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/HowToPlayBoard";
import { SOLITAIRE_RETRACTED_MOVE_LABEL } from "@/games/solitaire/ui/score-vocabulary";

/** 矢印に添える操作の名前。 */
const stepNames = {
  move: "動かす",
  draw: "めくる",
} as const satisfies Record<SolitaireRetractionFlow["step"], string>;

/** 図の下に添える流れ。流れごとに違う言葉にする。 */
const flowCaptions = ["動かして/取り消す", "めくって/取り消す"] as const;

/**
 * 取り消した手に数える流れを、始まりのコマから手を打った後のコマへの矢印と、待ったで始まりへ戻す逆向きの矢印でつないだ押せない図で並べる。
 * 待ったの後の姿は始まりのコマと同じなので並べ直さず、狭い画面でも札を例の札と同じ大きさに保つ。
 * 動かす前のコマは置き元を本番の選んだ姿で、めくる前のコマは押した山札を無彩の枠で示す。図の下には流れと、その右に本番の数え方で
 * 数えた取り消した手を添える。待ったの名前はプレイ画面と同じ名前にする。
 */
export function RetractionFlows() {
  return (
    <FigureCardSizeScope size="flowFrame">
      <HowToPlayFlowFigures
        renderFrame={(frame) => (
          // 本番の盤面部品で描くので、押せない図として押しもカーソルも受けない。
          <div inert aria-hidden="true">
            <FigureCardWidth>
              {(cardWidth) => (
                <HowToPlayBoard
                  state={frame.state}
                  layout={retractionFlowLayout}
                  cardWidth={cardWidth}
                  columnCardCapacity={2}
                  selectedSource={frame.selectedSource ?? null}
                  operation={null}
                  pressedPile={frame.pressedPile}
                  groundPadding="compact"
                />
              )}
            </FigureCardWidth>
          </div>
        )}
        figures={retractionFlows.map(
          ({ frames, step, retractedMoveCount }, index) => ({
            frames,
            steps: [stepNames[step]],
            returnStep: PLAY_OPERATION_PHRASES.undo,
            caption: flowCaptions[index] ?? "",
            count: {
              label: SOLITAIRE_RETRACTED_MOVE_LABEL,
              value: `${retractedMoveCount}手`,
            },
          }),
        )}
      />
    </FigureCardSizeScope>
  );
}
