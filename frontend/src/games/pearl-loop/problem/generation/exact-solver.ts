import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";

/**
 * 切り口を越える糸の状態。マスの列ごとの縦の切り口と、いまのマスの左の切り口を、下の値で表す。
 * 0 は糸なし。1〜8 は `1 + 4 × (輪の閉じる側か) + 通り方`。
 */
const PASSED_STRAIGHT = 0;
const PASSED_TURN = 1;
/** 白い真珠をまっすぐ通って来て、次のマスで曲がる。 */
const MUST_TURN = 2;
/** 黒い真珠で曲がって来て、次のマスはまっすぐ通る。 */
const MUST_GO_STRAIGHT = 3;

const CUT_STATE_COUNT = 9;

/**
 * 左上のマスから順に、糸の切り口のつながりを持って答えの輪を数える。`limit` 個で止める。
 * 難易度の読むモデルとは別の計算なので、答えが1つであることを読むモデルから独立して確かめられる。
 */
export function countPearlLoopSolutions(
  { columns, rows, pearls }: PearlLoopBoard,
  limit = 2,
): number {
  const lastPearlCell = pearls.findLastIndex((pearl) => pearl !== null);
  const leftCut = columns;
  const weights = Array.from(
    { length: columns + 1 },
    (_, cut) => CUT_STATE_COUNT ** cut,
  );
  let total = 0;
  let counts = new Map<number, number>([[0, 1]]);

  function readCut(key: number, cut: number): number {
    return Math.floor(key / weights[cut]!) % CUT_STATE_COUNT;
  }

  /** 開く側どうし・閉じる側どうしをつないだとき、相手を失う切り口の側を入れ替える。切り口は、左の切り口をはさんで列の順に並ぶ。 */
  function flipPartner(key: number, column: number, opens: boolean): number {
    const step = opens ? 1 : -1;
    let depth = 1;
    for (let cut = column + step; ; cut += step) {
      const state = readCut(key, cut);
      if (state === 0) {
        continue;
      }
      depth += state >= 5 !== opens ? 1 : -1;
      if (depth === 0) {
        return key + (opens ? -4 : 4) * weights[cut]!;
      }
    }
  }

  for (let cell = 0; cell < pearls.length; cell += 1) {
    const pearl = pearls[cell] ?? null;
    const column = cell % columns;
    const canGoRight = column < columns - 1;
    const canGoDown = cell + columns < pearls.length;
    const downWeight = weights[column]!;
    const rightWeight = weights[leftCut]!;
    const nextCounts = new Map<number, number>();

    function add(key: number, count: number): void {
      nextCounts.set(key, (nextCounts.get(key) ?? 0) + count);
    }

    for (const [key, count] of counts) {
      const left = readCut(key, leftCut);
      const up = readCut(key, column);
      const rest = key - left * rightWeight - up * downWeight;

      if (left === 0 && up === 0) {
        if (pearl === null) {
          add(rest, count);
        }
        if (pearl !== "white" && canGoRight && canGoDown) {
          const passage = pearl === "black" ? MUST_GO_STRAIGHT : PASSED_TURN;
          add(
            rest + (1 + passage) * downWeight + (5 + passage) * rightWeight,
            count,
          );
        }
        continue;
      }

      if (left === 0 || up === 0) {
        const incoming = (left || up) - 1;
        const side = incoming - (incoming % 4);
        const passage = incoming % 4;
        const canTurn =
          pearl === null
            ? passage !== MUST_GO_STRAIGHT
            : pearl === "black" &&
              (passage === PASSED_STRAIGHT || passage === MUST_TURN);
        if (canTurn) {
          const next =
            1 + side + (pearl === "black" ? MUST_GO_STRAIGHT : PASSED_TURN);
          if (left !== 0 && canGoDown) {
            add(rest + next * downWeight, count);
          }
          if (up !== 0 && canGoRight) {
            add(rest + next * rightWeight, count);
          }
        }
        if (pearl !== "black" && passage !== MUST_TURN) {
          const next =
            1 +
            side +
            (pearl === "white" && passage === PASSED_STRAIGHT
              ? MUST_TURN
              : PASSED_STRAIGHT);
          if (left !== 0 && canGoRight) {
            add(rest + next * rightWeight, count);
          }
          if (up !== 0 && canGoDown) {
            add(rest + next * downWeight, count);
          }
        }
        continue;
      }

      const leftPassage = (left - 1) % 4;
      const upPassage = (up - 1) % 4;
      const canJoin =
        pearl === null
          ? leftPassage !== MUST_GO_STRAIGHT && upPassage !== MUST_GO_STRAIGHT
          : pearl === "black" && leftPassage % 2 === 0 && upPassage % 2 === 0;
      if (!canJoin) {
        continue;
      }
      const leftCloses = left >= 5;
      const upCloses = up >= 5;
      if (leftCloses === upCloses) {
        add(flipPartner(rest, column, !leftCloses), count);
      } else if (leftCloses) {
        add(rest, count);
      } else if (rest === 0 && cell >= lastPearlCell) {
        total += count;
        if (total >= limit) {
          return limit;
        }
      }
    }
    counts = nextCounts;
  }
  return total;
}
