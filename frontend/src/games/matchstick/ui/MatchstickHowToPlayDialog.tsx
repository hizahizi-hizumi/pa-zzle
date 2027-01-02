import type { ReactNode } from "react";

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
import { DigitShapes } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/DigitShapes";
import {
  equalsExample,
  incompleteExamples,
  limitExample,
  moveExample,
  plusExample,
  putBackExample,
  replaceExample,
} from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { GoalPlayback } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/GoalPlayback";
import { TouchableExample } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/TouchableExample";
import { matchstickGameIdentity } from "@/games/matchstick/ui/matchstick-game-identity";
import { SCORE_ITEM_LABELS } from "@/games/play-vocabulary";

type MatchstickHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: "動かした棒を/全部/もとの場所に/戻します。/時間と/ミスの回数は/そのままです。",
  },
  {
    item: playMenuOperationItems.replay,
    text: "同じ問題を/最初から/やり直します。/時間も/ミスの回数も/0に/戻ります。",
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
    description:
      "棒を/選びます。/棒を/持っている間は/へこんだ場所を/選びます。",
  },
  {
    keys: ["Enter", "Space"],
    description:
      "選んだ棒を/持ちます。/棒を/持っている間は/選んだ場所に/置きます。",
  },
  { keys: ["Esc"], description: "持った棒を/持つ前の場所に/戻します。" },
];

const scoreItems = Object.entries(MATCHSTICK_SCORE_MAXIMUMS) as [
  keyof typeof MATCHSTICK_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  // 何を数えて何点引くかは直後の行が言うので、引いていく元と下限だけを言う。
  accuracy: `${MATCHSTICK_SCORE_MAXIMUMS.accuracy}点から/ミスの分を/引きます。/0点より/下には/なりません。`,
  speed: `問題ごとの基準時間/以内なら/満点です。/超えると/下がります。/基準時間の${MATCHSTICK_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof MATCHSTICK_SCORE_MAXIMUMS, string>;

const scoreRows = {
  accuracy: (
    <HowToPlayScoreRow
      measure="ミス"
      deduction={`1回 −${MATCHSTICK_MISSED_PLACEMENT_PENALTY}点`}
      text="棒を/置いて/あと0本に/なるたびに/正しい式で/なければ/1回と/数えます。/あと1本/残っている間は/置き直しても/数えません。"
    />
  ),
  speed: (
    <HowToPlayScoreRow
      measure="基準時間"
      text="動かす本数が/多い問題や/答えの候補になる式が/多い問題ほど/長くなります。"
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
      description="マッチ棒を/動かして/間違った式を/直す/パズルです。"
      goal={<GoalPlayback />}
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="決められた本数の棒を/動かして/正しい式にします。"
            note="1本/動かす問題と/2本/動かす問題が/あります。/あと何本/動かせるかは/プレイ画面の上の/「あと」に/出ます。"
            arrangement="stacked"
            examples={<TouchableExample example={limitExample} />}
          />
          <HowToPlayRule
            text="棒を/動かして/数字だけでなく/「＋」「−」「＝」も/変えられます。"
            arrangement="stacked"
            examples={
              <>
                <TouchableExample example={plusExample} />
                <TouchableExample example={equalsExample} />
              </>
            }
          />
          <HowToPlayRule
            text="棒を/下の図の形に/並べて/数字を/作ります。"
            note="1・6・7・9は/いちばん下の段の形でも/作れます。/数字の角に/棒が/無いと/小さい点が/付きます。"
            arrangement="stacked"
            resettable={false}
            examples={<DigitShapes />}
          />
          <HowToPlayRule
            text="計算が/合っていても/「＝」が/2つある式と/0から始まる/2けたの数が/ある式は/完成しません。"
            arrangement="stacked"
            examples={incompleteExamples.map(({ reason, example }) => (
              <TouchableExample
                key={reason}
                example={example}
                incompleteReason={reason}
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
                text="棒を/押して/持つと/置ける場所が/へこみます。/へこんだ場所を/押すと/持った棒を/置けます。"
                note="棒を/へこんだ場所まで/引っ張っても/置けます。/持った棒か/離れた所を/押すと/持つ前の場所に/戻ります。/ほかの棒を/押すと/その棒に/持ち替えます。"
                arrangement="stacked"
                examples={<TouchableExample example={moveExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="あと0本で/完成しないときは/動かした棒を/ほかの場所に/置き直します。"
                note="正しい式に/ならなくても/知らせは/出ません。/動かした棒には/茶色の縁が/付いています。"
                arrangement="stacked"
                examples={<TouchableExample example={replaceExample} />}
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="あと0本のときに/ほかの棒を/動かすには/動かした棒を/もとの場所に/戻します。"
                note="もとの場所は/へこんだまま/残っています。"
                arrangement="stacked"
                examples={<TouchableExample example={putBackExample} />}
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
