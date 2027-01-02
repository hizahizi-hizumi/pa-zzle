import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayKey,
  HowToPlayKeyTable,
} from "@/components/HowToPlayKeyTable";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { SCORE_ITEM_LABELS } from "@/games/play-vocabulary";
import {
  WADO_KAICHIN_MISMATCHED_KANJI_PENALTY,
  WADO_KAICHIN_SCORE_MAXIMUMS,
  WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO,
} from "@/games/wado-kaichin/score";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";
import { WADO_KAICHIN_MISMATCHED_KANJI_LABEL } from "@/games/wado-kaichin/ui/score-vocabulary";
import { FigureCoin } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/FigureCoin";
import { GoalPlayback } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog/GoalPlayback";
import { wadoKaichinGameIdentity } from "@/games/wado-kaichin/ui/wado-kaichin-game-identity";

type WadoKaichinHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const verdictLabels = {
  allowed: "4つとも熟語",
  disallowed: "熟語は1つだけ",
} as const;

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.replay,
    text: "時間と/合わなかった字の数を/0に/戻して/同じ問題を/最初から/やり直します。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["A〜Z"], description: "ローマ字で/読みを/打ちます。" },
  { keys: ["Backspace"], description: "読みを/1字/消します。" },
  {
    keys: ["←", "→", "↑", "↓"],
    description: "候補の漢字を/選びます。",
  },
  { keys: ["Enter"], description: "選んだ漢字を/硬貨に/入れます。" },
];

export function WadoKaichinHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: WadoKaichinHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={wadoKaichinGameIdentity}
      description="まわりの/4つの漢字の/どれとも/熟語になる/1字を/硬貨の穴に/入れる/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <HowToPlayRule
          text="左と上の漢字の/後ろ、/右と下の漢字の/前に/続けて/2字の熟語を/4つ/作ります。"
          note="熟語になった所の/矢印が/太くなります。"
          resettable={false}
          examples={
            <>
              <HowToPlayExample
                figure={
                  <FigureCoin
                    surroundings={wadoKaichinGuideExamples.solved}
                    center="日"
                  />
                }
                caption={
                  <HowToPlayVerdict verdict="allowed" labels={verdictLabels} />
                }
              />
              <HowToPlayExample
                figure={
                  <FigureCoin
                    surroundings={wadoKaichinGuideExamples.practice}
                    center="大"
                  />
                }
                caption={
                  <HowToPlayVerdict
                    verdict="disallowed"
                    labels={verdictLabels}
                  />
                }
              />
            </>
          }
        />
      }
      operations={
        <>
          <HowToPlaySection
            title="漢字の入れ方"
            lead="読みを/打つと/その読みの漢字が/並びます。/押した漢字が/硬貨に/入ります。/別の漢字を/押すと/入れ替わります。"
          />
          <HowToPlaySection title="やり直し">
            <HowToPlayMenuOperations operations={menuOperations} />
          </HowToPlaySection>
          <HowToPlaySection title="キーボード" availability="fine-pointer">
            <li>
              <HowToPlayKeyTable keys={keyboardKeys} />
            </li>
          </HowToPlaySection>
        </>
      }
      scoring={
        <>
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.speed}
            value={`${WADO_KAICHIN_SCORE_MAXIMUMS.speed}点`}
            lead={`基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${WADO_KAICHIN_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`}
          />
          <HowToPlaySection
            title={SCORE_ITEM_LABELS.accuracy}
            value={`${WADO_KAICHIN_SCORE_MAXIMUMS.accuracy}点`}
          >
            <HowToPlayScoreRow
              measure={`${WADO_KAICHIN_MISMATCHED_KANJI_LABEL}/1個`}
              deduction={`−${WADO_KAICHIN_MISMATCHED_KANJI_PENALTY}点`}
              text="熟語が/4つ/そろわなかった/字を/数えます。/同じ字を/入れ直しても/1個です。"
            />
          </HowToPlaySection>
        </>
      }
    />
  );
}
