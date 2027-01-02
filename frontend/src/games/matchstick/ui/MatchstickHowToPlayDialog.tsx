import type { ReactNode } from "react";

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
import { playMenuOperationItems } from "@/components/play-menu-operations";
import {
  MATCHSTICK_MISSED_PLACEMENT_PENALTY,
  MATCHSTICK_SCORE_MAXIMUMS,
  MATCHSTICK_SPEED_ZERO_SCORE_RATIO,
} from "@/games/matchstick/score";
import {
  acceptedDigitFigures,
  changeRuleExample,
  limitRuleExample,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/GoalPlayback";
import { HowToPlayFigure } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/HowToPlayFigure";
import { TouchableExample } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/TouchableExample";
import { matchstickGameIdentity } from "@/games/matchstick/ui/matchstick-game-identity";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type MatchstickHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "動かした棒を/全部/元の場所に/戻します。/時間は/戻りません。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/0に/戻ります。",
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの別の問題に/変えます。",
  },
];

const keyboardKeys: readonly HowToPlayKey[] = [
  { keys: ["Tab"], description: "盤面まで/進みます。" },
  {
    keys: ["↑", "↓", "←", "→"],
    description: "棒を/選びます。/棒を/持っている間は/置き場所を/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description: "選んだ棒を/持ちます。/持った棒を/選んだ場所に/置きます。",
  },
  { keys: ["Esc"], description: "持った棒を/元の場所に/戻します。" },
];

const scoreItems = Object.entries(MATCHSTICK_SCORE_MAXIMUMS) as [
  keyof typeof MATCHSTICK_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${MATCHSTICK_SCORE_MAXIMUMS.accuracy}点から/ミス/1回ごとに/${MATCHSTICK_MISSED_PLACEMENT_PENALTY}点/下がります。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/基準時間の${MATCHSTICK_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof MATCHSTICK_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <HowToPlayScoreRow
      measure="ミス"
      text={`動かせる本数を/全部/動かしても/正しい式に/ならなかった/回数です。/「${PLAY_OPERATION_LABELS.restart}」の/前の回数も/数えます。`}
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="動かす本数と/答えの/候補になる式が/多い問題ほど/長くなります。"
    />
  ),
} as const satisfies Record<keyof typeof MATCHSTICK_SCORE_MAXIMUMS, ReactNode>;

export function MatchstickHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: MatchstickHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={matchstickGameIdentity}
      description="マッチ棒を/動かして/間違った式を/正しい式に/直す/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="棒を/動かすと/別の数字や/記号に/変わります。"
            arrangement="stacked"
            examples={<TouchableExample example={changeRuleExample} />}
          />
          <HowToPlayRule
            text="決められた本数を/動かして/正しい式に/なったら/完成です。"
            note="動かせる残りの本数は/画面の上に/出ます。"
            arrangement="stacked"
            examples={<TouchableExample example={limitRuleExample} judged />}
          />
          <HowToPlayRule
            text="少し/形の違う/6・9・7・1も/同じ数字として/認めます。"
            resettable={false}
            examples={acceptedDigitFigures.map(({ digit, board }) => (
              <HowToPlayExample
                key={digit}
                figure={
                  <HowToPlayFigure
                    puzzle={{ startBoard: board, moveLimit: 1 }}
                    figure={{ board, liftedStick: null }}
                    size="example"
                  />
                }
                caption={digit}
              />
            ))}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="動かし方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="棒を/押して/持ち/置き場所を/押して/置きます。/引っ張っても/動かせます。"
                note="動かした棒は/何度でも/置き直せます。"
                arrangement="stacked"
                examples={<TouchableExample example={changeRuleExample} />}
              />
            </li>
          </HowToPlaySection>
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
      scoring={scoreItems.map(([item, maximum]) => (
        <HowToPlaySection
          key={item}
          title={SCORE_ITEM_LABELS[item]}
          value={`${maximum}点`}
          lead={scoreLeads[item]}
        >
          {scoreRows[item]}
        </HowToPlaySection>
      ))}
    />
  );
}
