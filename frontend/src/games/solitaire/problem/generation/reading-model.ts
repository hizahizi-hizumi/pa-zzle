import {
  addCard,
  type CardSet,
  canStack,
  createColumnsKey,
  hasCard,
  isSafeToFoundation,
  KING_RANK,
  ONTO,
  RANK,
  RANKS_PER_SUIT,
  removeCard,
  runStart,
  SUIT,
  TWIN,
  UNDER,
} from "@/games/solitaire/problem/generation/card-tables";

export type ReadingTab = readonly (readonly number[])[];
export type ReadingFoundations = readonly number[];

type ReadingChainCard = { card: number; source: "stock" | "foundation" };

export type ReadingMove = {
  kind: "F" | "R" | "E" | "P" | "B" | "BC";
  card: number;
  from: number;
  to: number;
  chain: readonly ReadingChainCard[];
};

type ReadingSuccessor = {
  priority: number;
  sub: number;
  move: ReadingMove;
  tab: ReadingTab;
  foundations: ReadingFoundations;
  pool: CardSet;
};

export type ReadingModelOptions = {
  partial: boolean;
  back: boolean;
  eager: boolean;
  partialFilter: "v1" | "v2";
  backChain: boolean;
};

const CHAIN_DEPTH = 12;

function isComplete(foundations: ReadingFoundations): boolean {
  return foundations.every((count) => count === RANKS_PER_SUIT);
}

export function getReadingPool(
  tab: ReadingTab,
  foundations: ReadingFoundations,
): CardSet {
  let pool = 0;
  const placed = new Uint8Array(52);
  for (const column of tab) {
    for (const card of column) {
      placed[card] = 1;
    }
  }
  for (let suit = 0; suit < 4; suit += 1) {
    for (let rank = 0; rank < foundations[suit]!; rank += 1) {
      placed[suit * RANKS_PER_SUIT + rank] = 1;
    }
  }
  for (let card = 0; card < 52; card += 1) {
    if (placed[card] === 0) {
      pool = addCard(pool, card);
    }
  }
  return pool;
}

class ReadingLimit extends Error {}

type AutoResult = {
  tab: ReadingTab;
  foundations: ReadingFoundations;
  pool: CardSet;
  log: ReadingMove[];
};

export class ReadingSolver {
  private readonly options: ReadingModelOptions;
  private foundationTops: CardSet = 0;

  constructor(options: ReadingModelOptions) {
    this.options = options;
  }

  auto(
    tab0: ReadingTab,
    foundations0: ReadingFoundations,
    pool0: CardSet,
  ): AutoResult {
    // 送る札が無い局面が多いので、送る札が出るまで配列を写さない。
    let tab = tab0 as number[][];
    let foundations = foundations0 as number[];
    let copied = false;
    function copy(): void {
      if (!copied) {
        tab = [...tab0] as number[][];
        foundations = [...foundations0];
        copied = true;
      }
    }
    let pool = pool0;
    const log: ReadingMove[] = [];
    const { eager } = this.options;
    let moved = true;
    while (moved) {
      moved = false;
      for (let column = 0; column < 7; column += 1) {
        const cards = tab[column]!;
        if (cards.length === 0) {
          continue;
        }
        const card = cards[cards.length - 1]!;
        if (
          foundations[SUIT[card]!] === RANK[card]! - 1 &&
          (eager || isSafeToFoundation(card, foundations))
        ) {
          copy();
          foundations[SUIT[card]!]! += 1;
          tab[column] = cards.slice(0, -1);
          moved = true;
          log.push({ kind: "F", card, from: column, to: -1, chain: [] });
        }
      }
      for (let suit = 0; suit < 4; suit += 1) {
        if (foundations[suit]! >= RANKS_PER_SUIT) {
          continue;
        }
        const card = suit * RANKS_PER_SUIT + foundations[suit]!;
        if (
          hasCard(pool, card) &&
          (eager || isSafeToFoundation(card, foundations))
        ) {
          copy();
          foundations[suit]! += 1;
          pool = removeCard(pool, card);
          moved = true;
          log.push({ kind: "F", card, from: -2, to: -1, chain: [] });
        }
      }
    }
    return { tab, foundations, pool, log };
  }

  // 奥の同じマークの小さい札を組札へ送るにはこの札をどかす必要があり、両方の置き先が使えなければ解けない。
  isDead(tab: ReadingTab, foundations: ReadingFoundations): boolean {
    for (const column of tab) {
      for (let index = 1; index < column.length; index += 1) {
        const card = column[index]!;
        if (RANK[card] === KING_RANK || canStack(card, column[index - 1]!)) {
          continue;
        }
        const suit = SUIT[card]!;
        const rank = RANK[card]!;
        let lowerBelow = false;
        for (let below = 0; below < index; below += 1) {
          const other = column[below]!;
          if (SUIT[other] === suit && RANK[other]! < rank) {
            lowerBelow = true;
          }
        }
        if (!lowerBelow) {
          continue;
        }
        let placeable = false;
        for (const base of ONTO[card]!) {
          if (column.indexOf(base) >= 0 && column.indexOf(base) < index) {
            continue;
          }
          // 組札から戻す手を許さない探索では、組札の札も置き先に使えない。
          if (!this.options.back && foundations[SUIT[base]!]! >= RANK[base]!) {
            continue;
          }
          placeable = true;
          break;
        }
        if (!placeable) {
          return true;
        }
      }
    }
    return false;
  }

  private listLandings(
    card: number,
    fromColumn: number,
    tops: Int8Array,
    firstEmpty: number,
    foundations: ReadingFoundations,
    pool: CardSet,
    depth: number,
  ): { to: number; chain: ReadingChainCard[] }[] {
    if (RANK[card] === KING_RANK) {
      return firstEmpty >= 0 ? [{ to: firstEmpty, chain: [] }] : [];
    }
    const result: { to: number; chain: ReadingChainCard[] }[] = [];
    for (const base of ONTO[card]!) {
      const column = tops[base]!;
      if (column >= 0) {
        if (column !== fromColumn) {
          result.push({ to: column, chain: [] });
        }
        continue;
      }
      if (depth <= 0) {
        continue;
      }
      let source: ReadingChainCard["source"];
      if (hasCard(pool, base)) {
        source = "stock";
      } else if (this.options.back && foundations[SUIT[base]!] === RANK[base]) {
        source = "foundation";
      } else {
        continue;
      }
      for (const landing of this.listLandings(
        base,
        fromColumn,
        tops,
        firstEmpty,
        foundations,
        pool,
        depth - 1,
      )) {
        result.push({
          to: landing.to,
          chain: [...landing.chain, { card: base, source }],
        });
      }
    }
    return result;
  }

  private hasUser(
    card: number,
    movable: CardSet,
    reserve: CardSet,
    memo: Map<number, boolean>,
    depth: number,
  ): boolean {
    const known = memo.get(card);
    if (known !== undefined) {
      return known;
    }
    memo.set(card, false);
    let ok = false;
    for (const user of UNDER[card]!) {
      if (hasCard(movable, user)) {
        ok = true;
        break;
      }
      if (this.options.backChain && hasCard(this.foundationTops, user)) {
        ok = true;
        break;
      }
      if (
        depth < 13 &&
        hasCard(reserve, user) &&
        this.hasUser(user, movable, reserve, memo, depth + 1)
      ) {
        ok = true;
        break;
      }
    }
    memo.set(card, ok);
    return ok;
  }

  listMoves(
    tab: ReadingTab,
    foundations: ReadingFoundations,
    pool: CardSet,
  ): ReadingSuccessor[] {
    const { partial, back, eager, partialFilter, backChain } = this.options;
    const out: ReadingSuccessor[] = [];
    const starts = tab.map((column) =>
      column.length > 0 ? runStart(column) : 0,
    );
    let firstEmpty = -1;
    for (let column = 0; column < 7; column += 1) {
      if (tab[column]!.length === 0) {
        firstEmpty = column;
        break;
      }
    }
    const tops = new Int8Array(52).fill(-1);
    tab.forEach((column, index) => {
      if (column.length > 0) {
        tops[column[column.length - 1]!] = index;
      }
    });
    let movable = 0;
    tab.forEach((column, index) => {
      if (column.length === 0) {
        return;
      }
      if (partial) {
        for (let k = starts[index]!; k < column.length; k += 1) {
          movable = addCard(movable, column[k]!);
        }
      } else {
        movable = addCard(movable, column[starts[index]!]!);
      }
    });
    let foundationTops = 0;
    if (back) {
      for (let suit = 0; suit < 4; suit += 1) {
        if (foundations[suit]! > 0) {
          foundationTops = addCard(
            foundationTops,
            suit * RANKS_PER_SUIT + foundations[suit]! - 1,
          );
        }
      }
    }
    this.foundationTops = foundationTops;

    if (!eager) {
      tab.forEach((column, index) => {
        if (column.length === 0) {
          return;
        }
        const card = column[column.length - 1]!;
        if (foundations[SUIT[card]!] === RANK[card]! - 1) {
          const nextTab = [...tab];
          nextTab[index] = column.slice(0, -1);
          const nextFoundations = [...foundations];
          nextFoundations[SUIT[card]!]! += 1;
          out.push({
            priority: 0,
            sub: 0,
            move: { kind: "F", card, from: index, to: -1, chain: [] },
            tab: nextTab,
            foundations: nextFoundations,
            pool,
          });
        }
      });
      for (let suit = 0; suit < 4; suit += 1) {
        if (foundations[suit]! >= RANKS_PER_SUIT) {
          continue;
        }
        const card = suit * RANKS_PER_SUIT + foundations[suit]!;
        if (hasCard(pool, card)) {
          const nextFoundations = [...foundations];
          nextFoundations[suit]! += 1;
          out.push({
            priority: 0,
            sub: 0,
            move: { kind: "F", card, from: -2, to: -1, chain: [] },
            tab,
            foundations: nextFoundations,
            pool: removeCard(pool, card),
          });
        }
      }
    }

    let kingAvailable: boolean | null = null;
    tab.forEach((column, index) => {
      if (column.length === 0) {
        return;
      }
      const start = starts[index]!;
      const last = partial ? column.length - 1 : start;
      for (let k = start; k <= last; k += 1) {
        const card = column[k]!;
        let kind: ReadingMove["kind"];
        if (k > start) {
          const below = column[k - 1]!;
          let useful = foundations[SUIT[below]!] === RANK[below]! - 1;
          // v2の枝刈りでは、使う直前まで部分移動を遅らせても解き筋が残ることを利用する。
          if (partialFilter === "v1") {
            if (!useful) {
              const twin = TWIN[card]!;
              useful =
                hasCard(movable, twin) ||
                hasCard(pool, twin) ||
                hasCard(foundationTops, twin);
            }
            if (!useful) {
              for (const base of ONTO[below]!) {
                const target = tops[base]!;
                if (target >= 0 && target !== index) {
                  useful = true;
                }
              }
            }
          } else if (!useful) {
            const twin = TWIN[card]!;
            if (hasCard(movable, twin)) {
              useful = true;
            } else if (backChain && hasCard(foundationTops, twin)) {
              useful = true;
            } else if (hasCard(pool, twin) || hasCard(foundationTops, twin)) {
              useful = this.hasUser(
                twin,
                movable,
                pool + foundationTops,
                new Map(),
                0,
              );
            }
          }
          if (!useful) {
            continue;
          }
          kind = "P";
        } else if (k === 0) {
          if (RANK[card] === KING_RANK) {
            continue;
          }
          if (kingAvailable === null) {
            kingAvailable = false;
            tab.forEach((other, otherIndex) => {
              for (
                let k2 = other.length > 0 ? starts[otherIndex]! : 0;
                k2 < other.length;
                k2 += 1
              ) {
                if (RANK[other[k2]!] === KING_RANK && k2 > 0) {
                  kingAvailable = true;
                }
              }
            });
            for (let suit = 0; suit < 4; suit += 1) {
              const king = suit * RANKS_PER_SUIT + KING_RANK - 1;
              if (
                hasCard(pool, king) ||
                (back && foundations[suit] === RANKS_PER_SUIT)
              ) {
                kingAvailable = true;
              }
            }
          }
          if (!kingAvailable) {
            continue;
          }
          kind = "E";
        } else {
          kind = "R";
        }
        for (const { to, chain } of this.listLandings(
          card,
          index,
          tops,
          firstEmpty,
          foundations,
          pool,
          CHAIN_DEPTH,
        )) {
          const nextTab = [...tab];
          let nextFoundations = foundations;
          let nextPool = pool;
          if (chain.length > 0) {
            const changed = [...foundations];
            for (const link of chain) {
              if (link.source === "stock") {
                nextPool = removeCard(nextPool, link.card);
              } else {
                changed[SUIT[link.card]!]! -= 1;
              }
            }
            nextFoundations = changed;
          }
          nextTab[index] = column.slice(0, k);
          nextTab[to] = [
            ...tab[to]!,
            ...chain.map((link) => link.card),
            ...column.slice(k),
          ];
          const basePriority = kind === "R" ? 1 : kind === "E" ? 4 : 5;
          out.push({
            priority: basePriority + (chain.length > 0 ? 1 : 0),
            sub: k > 0 ? RANK[column[k - 1]!]! : 0,
            move: { kind, card, from: index, to, chain },
            tab: nextTab,
            foundations: nextFoundations,
            pool: nextPool,
          });
        }
      }
    });

    if (back && partialFilter !== "v1") {
      const useful = backChain
        ? null
        : this.findUsefulCards(foundations, pool, movable);
      for (let suit = 0; suit < 4; suit += 1) {
        if (foundations[suit] === 0) {
          continue;
        }
        if (useful !== null) {
          let reachable = false;
          for (let rank = 0; rank < foundations[suit]!; rank += 1) {
            if (useful[suit * RANKS_PER_SUIT + rank] === 1) {
              reachable = true;
            }
          }
          if (!reachable) {
            continue;
          }
        }
        const card = suit * RANKS_PER_SUIT + foundations[suit]! - 1;
        for (let column = 0; column < 7; column += 1) {
          const target = tab[column]!;
          if (target.length > 0) {
            if (!canStack(card, target[target.length - 1]!)) {
              continue;
            }
          } else if (RANK[card] !== KING_RANK || column !== firstEmpty) {
            continue;
          }
          const nextTab = [...tab];
          nextTab[column] = [...target, card];
          const nextFoundations = [...foundations];
          nextFoundations[suit]! -= 1;
          out.push({
            priority: 6,
            sub: 0,
            move: { kind: "B", card, from: -1, to: column, chain: [] },
            tab: nextTab,
            foundations: nextFoundations,
            pool,
          });
        }
      }
    }

    // 規則上の手を網羅するには、組札の札を足場の上へ戻す手も必要になる。
    if (back && backChain) {
      for (let suit = 0; suit < 4; suit += 1) {
        if (foundations[suit] === 0) {
          continue;
        }
        const card = suit * RANKS_PER_SUIT + foundations[suit]! - 1;
        const lowered = [...foundations];
        lowered[suit]! -= 1;
        for (const { to, chain } of this.listLandings(
          card,
          -1,
          tops,
          firstEmpty,
          lowered,
          pool,
          CHAIN_DEPTH,
        )) {
          if (chain.length === 0) {
            continue;
          }
          const nextTab = [...tab];
          const nextFoundations = [...lowered];
          let nextPool = pool;
          for (const link of chain) {
            if (link.source === "stock") {
              nextPool = removeCard(nextPool, link.card);
            } else {
              nextFoundations[SUIT[link.card]!]! -= 1;
            }
          }
          nextTab[to] = [...tab[to]!, ...chain.map((link) => link.card), card];
          out.push({
            priority: 7,
            sub: 0,
            move: { kind: "BC", card, from: -1, to, chain },
            tab: nextTab,
            foundations: nextFoundations,
            pool: nextPool,
          });
        }
      }
    }

    // 調査コードの list.sort と同じく、優先度と sub の順に並べ、同じものは作った順のまま残す（Array.prototype.sort は安定）。
    // 調査版7と手の優先度・生成順を揃え、有限探索の打ち切り結果を比較できるようにする。
    out.sort(
      (left, right) => left.priority - right.priority || left.sub - right.sub,
    );
    return out;
  }

  /**
   * 組札から戻して役に立ち得る札: 今動かせる列の札を乗せられる札と、役に立ち得る山札・組札の札を乗せられる札を、
   * 組札の重なり順を無視して広げた集まり（本当に役立つ札を必ず含む緩めた判定）。
   */
  private findUsefulCards(
    foundations: ReadingFoundations,
    pool: CardSet,
    movable: CardSet,
  ): Uint8Array {
    const reserve = new Uint8Array(52);
    for (let card = 0; card < 52; card += 1) {
      if (hasCard(pool, card)) {
        reserve[card] = 1;
      }
    }
    for (let suit = 0; suit < 4; suit += 1) {
      for (let rank = 0; rank < foundations[suit]!; rank += 1) {
        reserve[suit * RANKS_PER_SUIT + rank] = 1;
      }
    }
    const useful = new Uint8Array(52);
    let frontier: number[] = [];
    for (let card = 0; card < 52; card += 1) {
      if (hasCard(movable, card)) {
        frontier.push(card);
      }
    }
    while (frontier.length > 0) {
      const added: number[] = [];
      for (const user of frontier) {
        for (const base of ONTO[user]!) {
          if (useful[base] === 0) {
            useful[base] = 1;
            added.push(base);
          }
        }
      }
      frontier = added.filter((card) => reserve[card] === 1);
    }
    return useful;
  }

  solve(
    tab: ReadingTab,
    limit: number,
  ): {
    status: "win" | "lose" | "unknown";
    nodes: number;
    path: ReadingMove[] | null;
  } {
    const seen = new Set<string>();
    let nodes = 0;
    type Frame = {
      log: ReadingMove[];
      moves: ReadingSuccessor[];
      next: number;
    };
    const stack: Frame[] = [];

    function open(
      solver: ReadingSolver,
      tab0: ReadingTab,
      foundations0: ReadingFoundations,
      pool0: CardSet,
    ): { result: boolean | null; frame: Frame | null; log: ReadingMove[] } {
      const auto = solver.auto(tab0, foundations0, pool0);
      if (isComplete(auto.foundations)) {
        return { result: true, frame: null, log: auto.log };
      }
      const key = createColumnsKey(auto.tab, auto.foundations);
      if (seen.has(key)) {
        return { result: false, frame: null, log: auto.log };
      }
      seen.add(key);
      nodes += 1;
      if (nodes > limit) {
        throw new ReadingLimit();
      }
      if (solver.isDead(auto.tab, auto.foundations)) {
        return { result: false, frame: null, log: auto.log };
      }
      return {
        result: null,
        frame: {
          log: auto.log,
          moves: solver.listMoves(auto.tab, auto.foundations, auto.pool),
          next: 0,
        },
        log: auto.log,
      };
    }

    const foundations = [0, 0, 0, 0];
    try {
      const root = open(
        this,
        tab,
        foundations,
        getReadingPool(tab, foundations),
      );
      if (root.result === true) {
        return { status: "win", nodes, path: root.log };
      }
      if (root.frame === null) {
        return { status: "lose", nodes, path: null };
      }
      stack.push(root.frame);
      while (stack.length > 0) {
        const frame = stack[stack.length - 1]!;
        const successor = frame.moves[frame.next];
        if (successor === undefined) {
          stack.pop();
          continue;
        }
        frame.next += 1;
        const child = open(
          this,
          successor.tab,
          successor.foundations,
          successor.pool,
        );
        if (child.result === true) {
          const path: ReadingMove[] = [];
          for (const opened of stack) {
            path.push(...opened.log, opened.moves[opened.next - 1]!.move);
          }
          path.push(...child.log);
          return { status: "win", nodes, path };
        }
        if (child.frame !== null) {
          stack.push(child.frame);
        }
      }
    } catch (error) {
      if (error instanceof ReadingLimit) {
        return { status: "unknown", nodes, path: null };
      }
      throw error;
    }
    return { status: "lose", nodes, path: null };
  }
}

// 勝ちへの経路上の局面はすべて解け、探索し切って勝ちがなければ訪問した全局面が解けない。
export class ReadingOracle {
  private readonly solver = new ReadingSolver({
    partial: true,
    back: true,
    eager: false,
    partialFilter: "v2",
    backChain: true,
  });
  private readonly deadKeys = new Set<string>();
  private readonly aliveKeys = new Set<string>();
  private readonly unknownKeys = new Set<string>();
  private readonly limit: number;
  private readonly budget: number;
  used = 0;
  queries = 0;
  unknown = 0;

  constructor(limit: number, budget: number) {
    this.limit = limit;
    this.budget = budget;
  }

  query(
    tab0: ReadingTab,
    foundations0: ReadingFoundations,
    pool0: CardSet,
  ): boolean | null {
    const solver = this.solver;
    const root = solver.auto(tab0, foundations0, pool0);
    if (isComplete(root.foundations)) {
      return true;
    }
    const rootKey = createColumnsKey(root.tab, root.foundations);
    if (this.deadKeys.has(rootKey)) {
      return false;
    }
    if (this.aliveKeys.has(rootKey)) {
      return true;
    }
    // 調査版7と同じ有限探索にするため、打ち切った局面は再試行しない。
    if (this.unknownKeys.has(rootKey)) {
      return null;
    }
    this.queries += 1;
    if (this.used > this.budget) {
      this.unknown += 1;
      this.unknownKeys.add(rootKey);
      return null;
    }
    const local = new Set<string>();
    let nodes = 0;
    type Frame = { key: string; moves: ReadingSuccessor[]; next: number };
    const stack: Frame[] = [];
    const { aliveKeys, deadKeys, limit } = this;

    function open(
      tab: ReadingTab,
      foundations: ReadingFoundations,
      pool: CardSet,
    ): { result: boolean | null; key: string | null; frame: Frame | null } {
      const auto = solver.auto(tab, foundations, pool);
      if (isComplete(auto.foundations)) {
        return { result: true, key: null, frame: null };
      }
      const key = createColumnsKey(auto.tab, auto.foundations);
      if (aliveKeys.has(key)) {
        return { result: true, key, frame: null };
      }
      if (deadKeys.has(key) || local.has(key)) {
        return { result: false, key: null, frame: null };
      }
      local.add(key);
      nodes += 1;
      if (nodes > limit) {
        throw new ReadingLimit();
      }
      if (solver.isDead(auto.tab, auto.foundations)) {
        return { result: false, key: null, frame: null };
      }
      return {
        result: null,
        key,
        frame: {
          key,
          moves: solver.listMoves(auto.tab, auto.foundations, auto.pool),
          next: 0,
        },
      };
    }

    let won = false;
    const path: string[] = [];
    try {
      const first = open(root.tab, root.foundations, root.pool);
      if (first.result === true) {
        won = true;
        if (first.key !== null) {
          path.push(first.key);
        }
      } else if (first.frame !== null) {
        stack.push(first.frame);
        while (stack.length > 0) {
          const frame = stack[stack.length - 1]!;
          const successor = frame.moves[frame.next];
          if (successor === undefined) {
            stack.pop();
            continue;
          }
          frame.next += 1;
          const child = open(
            successor.tab,
            successor.foundations,
            successor.pool,
          );
          if (child.result === true) {
            won = true;
            if (child.key !== null) {
              path.push(child.key);
            }
            for (const opened of stack) {
              path.push(opened.key);
            }
            break;
          }
          if (child.frame !== null) {
            stack.push(child.frame);
          }
        }
      }
    } catch (error) {
      if (error instanceof ReadingLimit) {
        this.used += nodes;
        this.unknown += 1;
        this.unknownKeys.add(rootKey);
        return null;
      }
      throw error;
    }
    this.used += nodes;
    if (won) {
      for (const key of path) {
        this.aliveKeys.add(key);
      }
      return true;
    }
    for (const key of local) {
      this.deadKeys.add(key);
    }
    return false;
  }
}
