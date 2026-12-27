import {
  createProblemId,
  type ProblemId,
  type ProblemIdentity,
} from "@pa-zzle/shared/problem-id";
import type { PlayAttempt } from "@pa-zzle/shared/records/play-attempt";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import type { ReactNode } from "react";
import type { GamePictogramSource } from "@/components/GamePictogram";
import type {
  ProblemFeature,
  ProblemFeatureAxisDisplay,
} from "@/components/problem-features";
import type { ClearedProblemSource } from "@/features/records/cleared-problem";
import type { PlayRecordDisplayDefinition } from "@/features/records/ui/play-record-display";
import type { ZukanGameSource } from "@/features/zukan/zukan-collection";
import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";
import type { ResultRecordFeedback } from "@/games/play";
import type {
  ProblemFeatureAxis,
  ProblemFeatureValue,
} from "@/games/problem-feature";
import type { FeatureFlag } from "@/lib/feature-flags";

export type GameHomePath = Extract<FeatureFlag, `/puzzles/${string}`>;

export type RecordProblemPlayTarget = {
  difficulty: string;
  problemId: ProblemId;
};

export type RecordProblemPlayDestination = RecordProblemPlayTarget & {
  gameId: string;
};

export type GameNavigation = {
  openGameHome: (
    selectedProblemId?: ProblemId,
    options?: { replacesHistory: boolean },
  ) => void;
  backToAppHome: () => void;
  startNewProblem: (
    difficulty: string,
    avoidedProblemId: ProblemId,
    options?: { replacesHistory: boolean },
  ) => void;
};

export type RecordResultContext = {
  recordFeedback: ResultRecordFeedback;
  onReplay: (() => void) | undefined;
  navigation: GameNavigation;
};

export type ProblemFeatureFilterAxis = {
  id: string;
  countRangeWidth?: number;
  display: ProblemFeatureAxisDisplay;
};

export type ProblemFeatureFilter = {
  axes: readonly ProblemFeatureFilterAxis[];
  /** 図鑑の全問を対象にするので、問題の生成・解析をせず問題集の項目から求める。 */
  findPoolProblemValues: (
    difficulty: DifficultyLevel,
    problemId: ProblemId,
  ) => ReadonlyMap<string, ProblemFeatureValue> | null;
};

export type GameCatalogEntry = {
  id: string;
  name: string;
  /** 名前を2行に折るときの切れ目。ブラウザの語の分割では切れない名前だけに付ける。 */
  nameWords?: readonly string[];
  pictogram: GamePictogramSource;
  /**
   * 背表紙の下端に立てる影絵の SVG（`games/<ゲーム>/assets/silhouette.svg`）。
   * viewBox は `-25.5 -90 51 92` で、y=0 を地面、横幅いっぱいを背表紙の幅とする。高さは 84 を目安に、並べて見た目の高さをそろえる。
   * 塗りは `currentColor`、くり抜く穴は `var(--game-spine-face)` で塗る。
   */
  silhouette: string;
  /** 名前のほかに、パズルの検索（SPEC-012）で当てる言葉。漢字を含む名前には読みを入れる。 */
  searchWords?: readonly string[];
  homePath: GameHomePath;
  synchronousProblemNavigation?: boolean;
  /** 問題を選んでいる間に読み込んでおき、プレイ画面で待つ時間を縮める。 */
  preloadProblemPool?: () => void;
  playRecordDisplay: PlayRecordDisplayDefinition;
  recordProblemPlayTarget: (
    record: PlayRecord,
  ) => RecordProblemPlayTarget | null;
  attemptProblemPlayTarget: (
    attempt: PlayAttempt,
  ) => RecordProblemPlayTarget | null;
  listPoolProblemIds: (difficulty: DifficultyLevel) => readonly ProblemId[];
  /** 図鑑で選んだ問題の表示時に重い生成・解析を行わないため、問題集の項目から求める。 */
  describePoolProblem: (
    difficulty: DifficultyLevel,
    problemId: ProblemId,
  ) => readonly ProblemFeature[] | null;
  problemFeatureFilter: ProblemFeatureFilter;
  renderRecordResult: (
    record: PlayRecord,
    context: RecordResultContext,
  ) => ReactNode | null;
};

export function toClearedProblemSource(
  game: GameCatalogEntry,
): ClearedProblemSource {
  return {
    id: game.id,
    recordProblemPlayTarget: game.recordProblemPlayTarget,
    playRecordDefinition: game.playRecordDisplay.definition,
  };
}

export function toZukanGameSource(game: GameCatalogEntry): ZukanGameSource {
  return {
    id: game.id,
    listPoolProblemIds: game.listPoolProblemIds,
    recordProblemPlayTarget: game.recordProblemPlayTarget,
    attemptProblemPlayTarget: game.attemptProblemPlayTarget,
    playRecordDefinition: game.playRecordDisplay.definition,
  };
}

export function resolveRecordProblemPlayTarget<Difficulty extends string>(
  difficulty: Difficulty | undefined,
  problemIdentity: ProblemIdentity,
  canSelectProblemById: (
    difficulty: Difficulty,
    problemId: ProblemId,
  ) => boolean,
): RecordProblemPlayTarget | null {
  if (difficulty === undefined) {
    return null;
  }

  const problemId = createProblemId(problemIdentity);
  return canSelectProblemById(difficulty, problemId)
    ? { difficulty, problemId }
    : null;
}

export function createProblemFeatureFilter<Features, Id extends string>(
  findPoolProblemFeatures: (
    difficulty: DifficultyLevel,
    problemId: ProblemId,
  ) => Features | null,
  axes: readonly ProblemFeatureAxis<Features, Id>[],
  displays: Readonly<Record<Id, ProblemFeatureAxisDisplay>>,
): ProblemFeatureFilter {
  return {
    axes: axes.map(({ id }) => {
      const display = displays[id];
      return {
        id,
        countRangeWidth:
          display.valueFormat.kind === "count"
            ? display.valueFormat.rangeWidth
            : undefined,
        display,
      };
    }),
    findPoolProblemValues(difficulty, problemId) {
      const features = findPoolProblemFeatures(difficulty, problemId);
      return features === null
        ? null
        : new Map(axes.map((axis) => [axis.id, axis.getValue(features)]));
    },
  };
}

export function findGameProblemDifficulty(
  game: GameCatalogEntry,
  problemId: string,
): DifficultyLevel | null {
  for (const { id } of difficultyLevels) {
    if (game.listPoolProblemIds(id).includes(problemId)) return id;
  }
  return null;
}
