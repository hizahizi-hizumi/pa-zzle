import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";
import type { TsumeReversiDifficulty } from "@/games/tsume-reversi/difficulty";
import { findShortestRightMove } from "@/games/tsume-reversi/problem/generation/reading-model";
import {
  type TsumeReversiReadingPosition,
  TsumeReversiReadingTree,
} from "@/games/tsume-reversi/problem/generation/reading-tree";
import {
  listTsumeReversiOrientations,
  measureTsumeReversiDifference,
} from "@/games/tsume-reversi/problem/generation/symmetry";
import type { TsumeReversiBoard } from "@/games/tsume-reversi/puzzle/board";

/** 黒か白が打ったマス。黒は 1 から、白は -1 から数えた番号。 */
type TurnLine = readonly number[];

/** 似た問題を除くときに見る、問題の姿。 */
export type TsumeReversiPoolCandidate = {
  gameIndex: number;
  board: TsumeReversiBoard;
  /** 黒がどう進めても、白が1回は打つか。 */
  forcesReply: boolean;
};

export type TsumeReversiProblemShape = {
  board: TsumeReversiBoard;
  orientations: readonly TsumeReversiBoard[];
  turnLine: TurnLine;
};

function compareLines(left: TurnLine, right: TurnLine): number {
  for (const [index, turn] of left.entries()) {
    const other = right[index];
    if (other === undefined) return 1;
    if (turn !== other) return turn - other;
  }
  return left.length - right.length;
}

/** いちばん短い正しい手とアプリの白で、最後まで進めた1本の手順。 */
function playShortestLine(board: TsumeReversiBoard): TurnLine {
  const tree = new TsumeReversiReadingTree();
  const line: number[] = [];
  let position: TsumeReversiReadingPosition = tree.getPosition(board);
  while (!position.isAllBlack) {
    if (tree.canMove(position, "black")) {
      const { move, next } = findShortestRightMove(tree, position);
      line.push(move.cellIndex + 1);
      position = next;
    }
    let [reply] = tree.listWhiteReplies(position, "app");
    while (reply !== undefined) {
      line.push(-(reply.move.cellIndex + 1));
      position = reply.next;
      [reply] = tree.canMove(position, "black")
        ? []
        : tree.listWhiteReplies(position, "app");
    }
  }
  return line;
}

/** 手順は、8通りの向きで進めた中の、並べていちばん小さいものにそろえる。 */
export function describeTsumeReversiProblem(
  board: TsumeReversiBoard,
): TsumeReversiProblemShape {
  const orientations = listTsumeReversiOrientations(board);
  const [turnLine] = orientations.map(playShortestLine).sort(compareLines);
  return { board, orientations, turnLine: turnLine! };
}

/** 違うマスがこの数以下なら、並べると同じ盤に見える。 */
const NEAR_CELL_COUNT = 3;

/** 同じ盤に見えるか、同じ所に打つだけになるか。 */
export function getTsumeReversiSimilarity(
  shape: TsumeReversiProblemShape,
  other: TsumeReversiProblemShape,
): "near-board" | "same-line" | null {
  if (
    measureTsumeReversiDifference(shape.board, other.orientations) <=
    NEAR_CELL_COUNT
  ) {
    return "near-board";
  }
  return compareLines(shape.turnLine, other.turnLine) === 0
    ? "same-line"
    : null;
}

/** 白が必ず1回は打つ問題の割合。レベル1は、白に打つ所を与えない手だけを覚える。上ほど、打たせた後まで読む問題を増やす。 */
const forcedReplyShares = {
  "1": 0,
  "2": 0.5,
  "3": 0.75,
  "4": 1,
  "5": 1,
} as const satisfies Record<TsumeReversiDifficulty, number>;

/** 1つのレベルで採る数。`forced` は、黒がどう進めても白が1回は打つ問題、`free` はほかの問題。 */
export type TsumeReversiPoolQuota = { forced: number; free: number };

export function getTsumeReversiPoolQuota(
  difficulty: TsumeReversiDifficulty,
  perLevel: number,
): TsumeReversiPoolQuota {
  const forced = Math.round(perLevel * forcedReplyShares[difficulty]);
  return { forced, free: perLevel - forced };
}

/** 数の少ない上のレベルから採る。下から採ると、同じ対局の上のレベルの問題が使えなくなる。 */
const pickingOrder = ["5", "4", "3", "2", "1"] as const;

export type TsumeReversiPick<Candidate> = {
  levels: Record<TsumeReversiDifficulty, Candidate[]>;
  dropped: {
    difficulty: TsumeReversiDifficulty;
    candidate: Candidate;
    reason: "same-game" | "near-board" | "same-line";
    /** 比べた相手のレベル。 */
    against: TsumeReversiDifficulty;
  }[];
};

/**
 * レベルごとの候補を、対局の番号の小さい順に採る。全レベルを通して、1つの対局から採るのは1問にし、採った問題と似た候補は除く。
 */
export function pickTsumeReversiPool<
  Candidate extends TsumeReversiPoolCandidate,
>(
  candidates: Readonly<Record<TsumeReversiDifficulty, readonly Candidate[]>>,
  quotas: Readonly<Record<TsumeReversiDifficulty, TsumeReversiPoolQuota>>,
): TsumeReversiPick<Candidate> {
  const levels: TsumeReversiPick<Candidate>["levels"] = {
    "1": [],
    "2": [],
    "3": [],
    "4": [],
    "5": [],
  };
  const dropped: TsumeReversiPick<Candidate>["dropped"] = [];
  const pickedGames = new Map<number, TsumeReversiDifficulty>();
  const pickedShapes: {
    difficulty: TsumeReversiDifficulty;
    shape: TsumeReversiProblemShape;
  }[] = [];

  function pickLevel(difficulty: TsumeReversiDifficulty): void {
    const vacancies = { ...quotas[difficulty] };
    for (const candidate of candidates[difficulty]) {
      if (vacancies.forced + vacancies.free === 0) return;
      const kind = candidate.forcesReply ? "forced" : "free";
      if (vacancies[kind] === 0) continue;
      const gameLevel = pickedGames.get(candidate.gameIndex);
      if (gameLevel !== undefined) {
        dropped.push({
          difficulty,
          candidate,
          reason: "same-game",
          against: gameLevel,
        });
        continue;
      }
      const shape = describeTsumeReversiProblem(candidate.board);
      const similarities = pickedShapes.flatMap((picked) => {
        const reason = getTsumeReversiSimilarity(shape, picked.shape);
        return reason === null ? [] : [{ reason, against: picked.difficulty }];
      });
      const similar =
        similarities.find(({ reason }) => reason === "near-board") ??
        similarities[0];
      if (similar !== undefined) {
        dropped.push({ difficulty, candidate, ...similar });
        continue;
      }
      vacancies[kind] -= 1;
      pickedGames.set(candidate.gameIndex, difficulty);
      pickedShapes.push({ difficulty, shape });
      levels[difficulty].push(candidate);
    }
  }

  for (const difficulty of pickingOrder) pickLevel(difficulty);
  return { levels, dropped };
}

/** この数の問題ごとに区切った中だけで、順番を混ぜる。 */
export const TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH = 20;

/**
 * 図鑑の番号の順に並べる。白が必ず打つ問題と打たない問題を、数の比で均等に混ぜる。そのままだと番号から白が打つかが分かるので、
 * 区切りの中で順番を混ぜる。
 */
export function arrangeTsumeReversiPool<
  Candidate extends Pick<TsumeReversiPoolCandidate, "forcesReply">,
>(
  difficulty: TsumeReversiDifficulty,
  candidates: readonly Candidate[],
): Candidate[] {
  const mixed = [false, true]
    .flatMap((forcesReply) => {
      const group = candidates.filter(
        (candidate) => candidate.forcesReply === forcesReply,
      );
      return group.map((candidate, index) => ({
        candidate,
        place: (index + 0.5) / group.length,
      }));
    })
    .sort((left, right) => left.place - right.place)
    .map(({ candidate }) => candidate);
  const random = createProblemSeededRandom(`order:${difficulty}`);
  return Array.from(
    { length: Math.ceil(mixed.length / TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH) },
    (_, block) =>
      shuffleProblemValues(
        mixed.slice(
          block * TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH,
          (block + 1) * TSUME_REVERSI_SHUFFLED_BLOCK_LENGTH,
        ),
        random,
      ),
  ).flat();
}
