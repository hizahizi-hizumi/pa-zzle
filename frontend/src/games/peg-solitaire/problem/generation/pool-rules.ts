import type { PegSolitaireDifficulty } from "@/games/peg-solitaire/difficulty";
import {
  hasOnePeg,
  listPegHoles,
  type PegPosition,
} from "@/games/peg-solitaire/problem/generation/peg-position";
import type { PositionReader } from "@/games/peg-solitaire/problem/generation/position-reader";
import {
  listOrientedPositions,
  type PegFigure,
  toPegFigure,
} from "@/games/peg-solitaire/problem/generation/symmetry";
import { pickPoolOrder } from "@/games/peg-solitaire/problem/generator";

/** 似た問題を除くときと、並べるときに見る、問題の姿。 */
export type PegSolitairePoolCandidate = {
  position: PegPosition;
  pegCount: number;
  figure: PegFigure;
  /** ペグを1つ除いた形の全部。 */
  figuresWithoutOnePeg: ReadonlySet<PegFigure>;
  /**
   * 始めの並びと、自然な手で1回跳んだ後の並びの形。間違いになる所がまだ先に残るものだけを入れる。
   * 間違いになる所の無いレベル1では、全部入れる。
   */
  openingFigures: ReadonlySet<PegFigure>;
  /** 山場の形。山場は、間違いになる所のうち、見比べる並びが最も多い所の並びで、同じ数なら全部。レベル1には無い。 */
  cruxFigures: ReadonlySet<PegFigure>;
};

/** レベルごとの問題の数と、同じ山場の問題を入れてよい数。 */
export const pegSolitairePoolPlans = {
  "1": { problemCount: 200, sameCruxLimit: Number.POSITIVE_INFINITY },
  // 山場の種類が少なく、どの見方でも浅く解けない問題は、同じ山場を4問まで入れても132問で尽きる。
  "2": { problemCount: 130, sameCruxLimit: 4 },
  "3": { problemCount: 300, sameCruxLimit: 2 },
  "4": { problemCount: 300, sameCruxLimit: 2 },
  "5": { problemCount: 500, sameCruxLimit: 1 },
} as const satisfies Record<
  PegSolitaireDifficulty,
  { problemCount: number; sameCruxLimit: number }
>;

/** 図鑑の番号の順で、同じ山場の問題を離す幅。 */
export const PEG_SOLITAIRE_SAME_CRUX_GAP = 9;

/** 自然な手で進んで出会う、間違いになる所の形と、そこで見比べる並びの数。 */
function measureTrapFigures(
  reader: PositionReader,
  position: PegPosition,
  readingDepth: number,
): {
  leadsToTrap: (position: PegPosition) => boolean;
  readPositionCounts: ReadonlyMap<PegFigure, number>;
} {
  const readPositionCounts = new Map<PegFigure, number>();
  const leading = new Map<PegPosition, boolean>();
  function visit(current: PegPosition): boolean {
    if (hasOnePeg(current)) {
      return false;
    }
    const known = leading.get(current);
    if (known !== undefined) {
      return known;
    }
    const traps = reader.listTraps(current, readingDepth);
    if (traps.length > 0) {
      const figure = toPegFigure(current);
      readPositionCounts.set(
        figure,
        Math.max(
          reader.countReadPositions(traps),
          readPositionCounts.get(figure) ?? 0,
        ),
      );
    }
    const ahead = reader
      .listChoices(current, "natural", readingDepth)
      .choices.map(visit);
    const leads = traps.length > 0 || ahead.includes(true);
    leading.set(current, leads);
    return leads;
  }
  visit(position);
  return { leadsToTrap: visit, readPositionCounts };
}

export function createPegSolitairePoolCandidate(
  reader: PositionReader,
  position: PegPosition,
  {
    difficulty,
    readingDepth,
  }: { difficulty: PegSolitaireDifficulty; readingDepth: number },
): PegSolitairePoolCandidate {
  const { leadsToTrap, readPositionCounts } = measureTrapFigures(
    reader,
    position,
    readingDepth,
  );
  const openings = [
    position,
    ...reader.listChoices(position, "natural", readingDepth).choices,
  ].filter((opening) => difficulty === "1" || leadsToTrap(opening));
  const heaviest = Math.max(...readPositionCounts.values());
  const pegHoles = listPegHoles(position);
  return {
    position,
    pegCount: pegHoles.length,
    figure: toPegFigure(position),
    figuresWithoutOnePeg: new Set(
      pegHoles.map((holeIndex) => toPegFigure(position - 2 ** holeIndex)),
    ),
    openingFigures: new Set(openings.map(toPegFigure)),
    cruxFigures: new Set(
      readPositionCounts
        .entries()
        .filter(([, count]) => count === heaviest)
        .map(([figure]) => figure),
    ),
  };
}

const similarityChecks = {
  "same-figure": (candidate, other) => candidate.figure === other.figure,
  "one-peg-moved": (candidate, other) =>
    !candidate.figuresWithoutOnePeg.isDisjointFrom(other.figuresWithoutOnePeg),
  "one-peg-added": (candidate, other) =>
    candidate.figuresWithoutOnePeg.has(other.figure) ||
    other.figuresWithoutOnePeg.has(candidate.figure),
  "joined-within-one-jump": (candidate, other) =>
    !candidate.openingFigures.isDisjointFrom(other.openingFigures),
} as const satisfies Record<
  string,
  (
    candidate: PegSolitairePoolCandidate,
    other: PegSolitairePoolCandidate,
  ) => boolean
>;

type PegSolitaireSimilarity = keyof typeof similarityChecks;

/**
 * 同じレベルに一緒に入れないほど似ているなら、その理由。
 * - `same-figure`: 回転・裏返し・置き場所の違いを除いて同じ形。
 * - `one-peg-moved`・`one-peg-added`: ペグを1つ移しただけか、1つ足しただけの形。
 * - `joined-within-one-jump`: 自然な手で1回まで跳ぶと同じ形になり、間違いになる所がまだ先に残る。
 */
export function findPegSolitaireSimilarity(
  candidate: PegSolitairePoolCandidate,
  other: PegSolitairePoolCandidate,
): PegSolitaireSimilarity | null {
  return (
    (Object.keys(similarityChecks) as PegSolitaireSimilarity[]).find((kind) =>
      similarityChecks[kind](candidate, other),
    ) ?? null
  );
}

export type PegSolitairePickOutcome =
  | PegSolitaireSimilarity
  | "same-crux"
  | "taken";

/** 理由は、似ている理由を先に、型に並べた順で見る。 */
function findPickOutcome(
  candidate: PegSolitairePoolCandidate,
  chosen: readonly PegSolitairePoolCandidate[],
  sameCruxLimit: number,
): PegSolitairePickOutcome {
  const similarities = new Set(
    chosen.map((other) => findPegSolitaireSimilarity(candidate, other)),
  );
  const similarity = (
    Object.keys(similarityChecks) as PegSolitaireSimilarity[]
  ).find((kind) => similarities.has(kind));
  if (similarity) {
    return similarity;
  }
  return candidate.cruxFigures
    .values()
    .some((figure) => countSameCrux(chosen, figure) >= sameCruxLimit)
    ? "same-crux"
    : "taken";
}

export function countSameCrux(
  candidates: readonly PegSolitairePoolCandidate[],
  cruxFigure: PegFigure,
): number {
  return candidates.filter(({ cruxFigures }) => cruxFigures.has(cruxFigure))
    .length;
}

/**
 * ペグの数ごとの候補から、採った数が最も少ないペグの数を選んでは、次の候補を1問採る。候補が尽きたペグの数の分は、ほかのペグの数が
 * 埋める。`onOutcome` は、見た候補を採ったか、どの理由で除いたかを知らせる。
 */
export function pickPegSolitairePool(
  groups: readonly {
    pegCount: number;
    candidates: Iterable<PegSolitairePoolCandidate>;
  }[],
  {
    problemCount,
    sameCruxLimit,
  }: { problemCount: number; sameCruxLimit: number },
  onOutcome?: (
    candidate: PegSolitairePoolCandidate,
    outcome: PegSolitairePickOutcome,
  ) => void,
): PegSolitairePoolCandidate[] {
  const chosen: PegSolitairePoolCandidate[] = [];
  const waitingGroups = groups.map(({ pegCount, candidates }) => ({
    pegCount,
    waiting: Iterator.from(candidates),
    takenCount: 0,
  }));
  while (chosen.length < problemCount && waitingGroups.length > 0) {
    waitingGroups.sort(
      (left, right) =>
        left.takenCount - right.takenCount || left.pegCount - right.pegCount,
    );
    const [group] = waitingGroups;
    const next = takeNext(group!.waiting);
    if (next === undefined) {
      waitingGroups.shift();
    } else {
      chosen.push(next);
      group!.takenCount += 1;
    }
  }
  return chosen;

  function takeNext(
    waiting: Iterator<PegSolitairePoolCandidate>,
  ): PegSolitairePoolCandidate | undefined {
    for (;;) {
      const { done, value: candidate } = waiting.next();
      if (done) {
        return undefined;
      }
      const outcome = findPickOutcome(candidate, chosen, sameCruxLimit);
      onOutcome?.(candidate, outcome);
      if (outcome === "taken") {
        return candidate;
      }
    }
  }
}

/** 同じ山場の問題を、全体を等分した所に1問ずつ置くための、並べる所。0以上1未満。 */
function assignPlaces(
  candidates: readonly PegSolitairePoolCandidate[],
): { candidate: PegSolitairePoolCandidate; place: number }[] {
  return [
    ...Map.groupBy(candidates, ({ figure, cruxFigures }) =>
      cruxFigures.size === 0 ? figure : Math.min(...cruxFigures),
    ),
  ].flatMap(([figure, same]) => {
    const shift = pickPoolOrder(`crux:${figure}`);
    return same.map((candidate, index) => ({
      candidate,
      place: (index + shift) / same.length,
    }));
  });
}

/**
 * 図鑑の番号の順に並べる。ペグの数を問題の数の割合どおりに混ぜ、同じ山場の問題は番号を離す。
 */
export function arrangePegSolitairePool(
  candidates: readonly PegSolitairePoolCandidate[],
): PegSolitairePoolCandidate[] {
  const queues = [
    ...Map.groupBy(
      assignPlaces(candidates),
      ({ candidate }) => candidate.pegCount,
    ),
  ]
    .sort(([left], [right]) => left - right)
    .map(([, group]) => ({
      problemCount: group.length,
      doneCount: 0,
      waiting: group
        .sort(
          (left, right) =>
            left.place - right.place ||
            left.candidate.position - right.candidate.position,
        )
        .map(({ candidate }) => candidate),
    }));
  const arranged: PegSolitairePoolCandidate[] = [];
  while (arranged.length < candidates.length) {
    const lags = queues.map(({ problemCount, doneCount, waiting }) =>
      waiting.length === 0
        ? Number.NEGATIVE_INFINITY
        : ((arranged.length + 1) * problemCount) / candidates.length -
          doneCount,
    );
    const queue = queues[lags.indexOf(Math.max(...lags))]!;
    const recent = arranged.slice(-PEG_SOLITAIRE_SAME_CRUX_GAP);
    const index = queue.waiting.findIndex(({ cruxFigures }) =>
      recent.every((other) => cruxFigures.isDisjointFrom(other.cruxFigures)),
    );
    arranged.push(...queue.waiting.splice(Math.max(index, 0), 1));
    queue.doneCount += 1;
  }
  return arranged;
}

/**
 * 問題集に書き出す向き。候補は、回転・裏返しで重なる並びのうち数が最も小さいものなので、そのまま出すと、ペグが盤の上と左に寄る。
 */
export function orientPegSolitairePoolPosition(
  position: PegPosition,
): PegPosition {
  const orientedPositions = listOrientedPositions(position);
  return orientedPositions[
    Math.floor(
      pickPoolOrder(`orientation:${position}`) * orientedPositions.length,
    )
  ]!;
}
