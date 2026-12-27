import type { GameResultScoreCriteria } from "@/components/GameResultScreen";
import {
  createScoreItemCriterion,
  describePenaltyScoreCriterion,
  describeSpeedScoreCriterion,
  formatOperationName,
  type SpeedFormulaTerm,
} from "@/components/game-result-score-criteria";
import type { MagicSquareResult } from "@/games/magic-square/play/use-magic-square-play";
import {
  countMagicSquareReworkSweeps,
  MAGIC_SQUARE_CORRECTION_PENALTY,
  MAGIC_SQUARE_SCORE_MAXIMUMS,
  MAGIC_SQUARE_SPEED_INITIAL_RECOGNITION_MS,
  MAGIC_SQUARE_SPEED_PER_CELL_MS,
  MAGIC_SQUARE_SPEED_PER_EMPTY_CELL_MS,
  MAGIC_SQUARE_SPEED_PER_REWORK_SWEEP_MS,
  MAGIC_SQUARE_SPEED_PER_STUCK_PLACE_MS,
  MAGIC_SQUARE_SPEED_PER_TIER3_PLACE_MS,
} from "@/games/magic-square/score";

type MagicSquareWorkload = MagicSquareResult["workload"];

function listSpeedFormula(workload: MagicSquareWorkload): SpeedFormulaTerm[] {
  const { cellCount, emptyCellCount, stuckPlaceCount, tier3PlaceCount } =
    workload;
  const reworkSweepCount = countMagicSquareReworkSweeps(workload);
  return [
    {
      label: "盤面把握",
      durationMs: MAGIC_SQUARE_SPEED_INITIAL_RECOGNITION_MS,
    },
    {
      label: "盤面",
      count: cellCount,
      unit: "マス",
      durationMsPerUnit: MAGIC_SQUARE_SPEED_PER_CELL_MS,
    },
    {
      label: "空き",
      count: emptyCellCount,
      unit: "マス",
      durationMsPerUnit: MAGIC_SQUARE_SPEED_PER_EMPTY_CELL_MS,
    },
    ...(stuckPlaceCount > 0
      ? [
          {
            label: "組の突き合わせ",
            count: stuckPlaceCount,
            unit: "か所",
            durationMsPerUnit: MAGIC_SQUARE_SPEED_PER_STUCK_PLACE_MS,
          } as const,
        ]
      : []),
    ...(tier3PlaceCount > 0
      ? [
          {
            label: "3マスの組",
            count: tier3PlaceCount,
            unit: "か所",
            durationMsPerUnit: MAGIC_SQUARE_SPEED_PER_TIER3_PLACE_MS,
          } as const,
        ]
      : []),
    ...(reworkSweepCount > 0
      ? [
          {
            label: "絞り直し",
            count: reworkSweepCount,
            unit: "回",
            durationMsPerUnit: MAGIC_SQUARE_SPEED_PER_REWORK_SWEEP_MS,
          } as const,
        ]
      : []),
  ];
}

function listSpeedFormulaNotes(workload: MagicSquareWorkload): string[] {
  return [
    "式の数はこの問題の盤面で決まり、解き方では変わらない。",
    ...(workload.stuckPlaceCount > 0
      ? [
          "組の突き合わせは、1マスだけ空いた列では決まらず、2マス以上空いた列の足してちょうどの組を、交わる列の組と突き合わせて決める所。",
        ]
      : []),
    ...(workload.tier3PlaceCount > 0
      ? ["3マスの組は、そのうち3マス空いた列の組まで読んで決める所。"]
      : []),
    ...(countMagicSquareReworkSweeps(workload) > 0
      ? [
          "絞り直しは、突き合わせても決まらず、残った候補で組を突き合わせ直す回数。",
        ]
      : []),
  ];
}

export function getMagicSquareScoreCriteria(
  result: MagicSquareResult,
): GameResultScoreCriteria {
  return [
    createScoreItemCriterion(
      "speed",
      describeSpeedScoreCriterion({
        maximum: MAGIC_SQUARE_SCORE_MAXIMUMS.speed,
        rule: result.speedRule,
        formula: listSpeedFormula(result.workload),
        notes: listSpeedFormulaNotes(result.workload),
      }),
    ),
    createScoreItemCriterion(
      "accuracy",
      describePenaltyScoreCriterion(
        MAGIC_SQUARE_SCORE_MAXIMUMS.accuracy,
        [
          {
            subject: "置き直し",
            unit: "回",
            points: MAGIC_SQUARE_CORRECTION_PENALTY,
          },
        ],
        [
          `置いた数が外れるたびに1回と数える。外す・置き換える・${formatOperationName("undo")}・${formatOperationName("restart")}のどれで外れても同じ。`,
          `ただし、列の端の色を変えなかった数は、ほかのマスを選ぶ前に直せば数えない。${formatOperationName("restart")}で外れた数はどれも数える。`,
          `${formatOperationName("undo")}・${formatOperationName("restart")}を押した回数では減らさない。`,
        ],
      ),
    ),
  ];
}
