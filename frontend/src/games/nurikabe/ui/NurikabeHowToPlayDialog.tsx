import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  type HowToPlayMenuOperation,
  HowToPlayMenuOperations,
} from "@/components/HowToPlayMenuOperations";
import { HowToPlayOperationRow } from "@/components/HowToPlayOperationRow";
import { HowToPlayOverlay } from "@/components/HowToPlayOverlay";
import { HowToPlayRule } from "@/components/HowToPlayRule";
import { HowToPlayScoreRow } from "@/components/HowToPlayScoreRow";
import { HowToPlaySection } from "@/components/HowToPlaySection";
import { howToPlayAvailabilityClassNames } from "@/components/how-to-play-availability";
import { playMenuOperationItems } from "@/components/play-menu-operations";
import { UndoButton } from "@/components/UndoButton";
import pictogramSvg from "@/games/nurikabe/assets/pictogram.svg?raw";
import { NURIKABE_DISPLAY_NAME } from "@/games/nurikabe/display-name";
import {
  NURIKABE_SCORE_MAXIMUMS,
  NURIKABE_SEA_ERASURE_PENALTY,
  NURIKABE_SPEED_ZERO_SCORE_RATIO,
} from "@/games/nurikabe/score";
import { NURIKABE_CONSECUTIVE_PRESS_MS } from "@/games/nurikabe/session/session";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";
import { NURIKABE_SEA_ERASURE_LABEL } from "@/games/nurikabe/ui/score-vocabulary";
import {
  PLAY_OPERATION_LABELS,
  SCORE_ITEM_LABELS,
} from "@/games/play-vocabulary";

type NurikabeHowToPlayDialogProps = {
  open: boolean;
  onClose: () => void;
  /** 遊び方を閉じてチュートリアルを開く。開いた画面が渡す。 */
  onOpenTutorial?: () => void;
};

const game = { name: NURIKABE_DISPLAY_NAME, pictogramSvg };

const { undo, restart } = PLAY_OPERATION_LABELS;

const consecutivePressSeconds = NURIKABE_CONSECUTIVE_PRESS_MS / 1_000;

const goalRows = ["2+#2+", "#####", "1#3+#", "###+#", "2+###"];

const goalBoardWidth =
  "min(100cqw, var(--how-to-play-goal-board-max, 100cqw), calc(100cqh - var(--how-to-play-goal-below, 0px)), 24rem)";

/** 例の盤面の幅。3列の盤で1マスを 36px にする。 */
const exampleBoardWidth = "6.75rem";

type RuleExample = {
  rows: readonly string[];
  verdict: "OK" | "NG";
};

const ruleExamples = {
  clueSize: [
    { rows: ["2+#", "###", "..."], verdict: "OK" },
    { rows: ["2++", "###", "..."], verdict: "NG" },
  ],
  oneClue: [
    { rows: ["2+#", "##.", "1##"], verdict: "OK" },
    { rows: ["2+1", "###", "..."], verdict: "NG" },
    { rows: ["+.#", "###", "..."], verdict: "NG" },
  ],
  connectedSea: [
    { rows: ["##1", "1##", "..."], verdict: "OK" },
    { rows: ["#1#", "1##", "..."], verdict: "NG" },
  ],
  noSeaBlock: [
    { rows: ["#1.", "##.", "..."], verdict: "OK" },
    { rows: ["##1", "##.", "..."], verdict: "NG" },
  ],
} as const satisfies Record<string, readonly RuleExample[]>;

const verdictLabels = {
  OK: "○ 決まりどおり",
  NG: "× 決まりに反する",
} as const satisfies Record<RuleExample["verdict"], string>;

function renderExamples(examples: readonly RuleExample[]) {
  return examples.map(({ rows, verdict }) => (
    <HowToPlayExample
      key={rows.join("/")}
      figure={<HowToPlayFigure rows={rows} boardWidth={exampleBoardWidth} />}
      caption={verdictLabels[verdict]}
    />
  ));
}

function ignoreFigurePress() {}

// 何が残り何が0に戻るかは、本番の session に合わせる。盤面を戻すは経過時間と回数を引き継ぎ、
// リセットと別の問題は新しいプレイを始める。
const menuOperations: readonly HowToPlayMenuOperation[] = [
  {
    item: playMenuOperationItems.restart,
    text: `時間と/${NURIKABE_SEA_ERASURE_LABEL}は/そのままで/数字だけの/盤面に/戻します。`,
    note: `戻して/消えた海も/${NURIKABE_SEA_ERASURE_LABEL}に/数えます。`,
  },
  {
    item: playMenuOperationItems.replay,
    text: `時間と/${NURIKABE_SEA_ERASURE_LABEL}も/0に戻して/同じ問題を/最初から/やり直します。`,
  },
  {
    item: playMenuOperationItems.startNewProblem,
    text: "同じレベルの/別の問題に/変えます。",
  },
];

/** 結果画面と同じ順に、評価の項目を満点と並べる。 */
const scoreItems = Object.entries(NURIKABE_SCORE_MAXIMUMS) as [
  keyof typeof NURIKABE_SCORE_MAXIMUMS,
  number,
][];

const scoreLeads = {
  accuracy: `${NURIKABE_SCORE_MAXIMUMS.accuracy}点から/引いていきます。/0点より/下には/なりません。`,
  speed: `問題ごとの/基準時間以内なら/満点です。/超えると/下がります。/基準時間の/${NURIKABE_SPEED_ZERO_SCORE_RATIO}倍で/0点です。`,
} as const satisfies Record<keyof typeof NURIKABE_SCORE_MAXIMUMS, string>;

function renderScoreRows(item: keyof typeof NURIKABE_SCORE_MAXIMUMS) {
  if (item === "speed") {
    return (
      <HowToPlayScoreRow
        measure="基準時間"
        text="塗る海の/マスが/多い問題ほど/長くなります。"
      />
    );
  }
  return (
    <HowToPlayScoreRow
      measure={NURIKABE_SEA_ERASURE_LABEL}
      deduction={`1マス −${NURIKABE_SEA_ERASURE_PENALTY}点`}
      text={`塗った海を/押す・なぞる・/「${undo}」・「${restart}」で/海でなくすと/数えます。/空白から/島の印へ/同じマスを/${consecutivePressSeconds}秒以内に/続けて押す間の/海は/数えません。`}
    />
  );
}

/** 遊び方。ルール・操作・採点のタブで、本番と同じ盤面の図と話し言葉の一文を並べる。 */
export function NurikabeHowToPlayDialog({
  open,
  onClose,
  onOpenTutorial,
}: NurikabeHowToPlayDialogProps) {
  return (
    <HowToPlayOverlay
      open={open}
      game={game}
      description="数字の/ぶんだけ/島を残して、/ほかのマスを/海に塗る/パズルです。"
      goal={
        <HowToPlayFigure rows={goalRows} boardWidth={goalBoardWidth} solved />
      }
      onClose={onClose}
      onOpenTutorial={onOpenTutorial}
      rules={
        <>
          <HowToPlayRule
            text="数字は/その島の/マスの数です。"
            note="塗らずに/残した/縦横に/つながる/マスが/島です。"
            examples={renderExamples(ruleExamples.clueSize)}
          />
          <HowToPlayRule
            text="どの島にも/数字は/ちょうど1つです。"
            note="数字の無い/島も/作りません。"
            examples={renderExamples(ruleExamples.oneClue)}
          />
          <HowToPlayRule
            text="海は/全部/縦横に/つながります。"
            examples={renderExamples(ruleExamples.connectedSea)}
          />
          <HowToPlayRule
            text="海は/2×2に/固まりません。"
            examples={renderExamples(ruleExamples.noSeaBlock)}
          />
        </>
      }
      operations={
        <>
          <HowToPlaySection title="塗り方">
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="マスを/押すたびに/海・島の印・空白の/順に/変わります。"
                note="島の印は/付けなくても/クリアできます。"
                arrangement="stacked"
                examples={
                  <HowToPlayExample
                    figure={
                      <HowToPlayFigure rows={["#+2."]} boardWidth="9rem" />
                    }
                  />
                }
              />
            </li>
            <li>
              <HowToPlayRule
                headingLevel={4}
                text="押したまま/なぞると、/押したマスと/同じに/続けて/塗れます。"
                note="押す前に/押したマスと/同じだった/マスだけを/塗り替えます。"
                arrangement="stacked"
                examples={
                  <HowToPlayExample
                    figure={
                      <HowToPlayFigure
                        rows={["###.", "1#.."]}
                        boardWidth="9rem"
                      />
                    }
                  />
                }
              />
            </li>
            <li className={howToPlayAvailabilityClassNames["fine-pointer"]}>
              <p className="text-heading">右クリックでは逆の順に変わります。</p>
            </li>
          </HowToPlaySection>
          <HowToPlaySection title="やり直し">
            <HowToPlayOperationRow
              visual={
                <span aria-hidden="true" inert className="flex">
                  <UndoButton disabled={false} onUndo={ignoreFigurePress} />
                </span>
              }
              text={`「${undo}」で/押してから/離すまでの/1回を/取り消します。`}
              note={`取り消して/消えた海も/${NURIKABE_SEA_ERASURE_LABEL}に/数えます。`}
            />
            <HowToPlayMenuOperations operations={menuOperations} />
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
          {renderScoreRows(item)}
        </HowToPlaySection>
      ))}
    />
  );
}
