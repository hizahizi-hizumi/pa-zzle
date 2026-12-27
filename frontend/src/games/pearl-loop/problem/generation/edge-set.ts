/**
 * 境目の集まり。境目の番号を桁とする2進数を、32桁ずつ分けて持つ。
 * 先読みで1問あたり数十万回も作り直すので、`Set` を使わない。
 */
export type EdgeSet = Int32Array;

/** 8×10 の盤面の境目142本が入る桁数。 */
export const EDGE_SET_LENGTH = 5;

export function createEdgeSet(edges: Iterable<number> = []): EdgeSet {
  const set = new Int32Array(EDGE_SET_LENGTH);
  for (const edge of edges) {
    addEdge(set, edge);
  }
  return set;
}

export function hasEdge(set: EdgeSet, edge: number): boolean {
  return ((set[edge >> 5]! >>> (edge & 31)) & 1) === 1;
}

export function addEdge(set: EdgeSet, edge: number): void {
  set[edge >> 5]! |= 1 << (edge & 31);
}

function countBits(word: number): number {
  let value = word - ((word >>> 1) & 0x55555555);
  value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
  return (((value + (value >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

export function countEdges(set: EdgeSet): number {
  let count = 0;
  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    count += countBits(set[word]!);
  }
  return count;
}

export function countSharedEdges(one: EdgeSet, other: EdgeSet): number {
  let count = 0;
  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    count += countBits(one[word]! & other[word]!);
  }
  return count;
}

export function hasAnyEdge(set: EdgeSet): boolean {
  return (set[0]! | set[1]! | set[2]! | set[3]! | set[4]!) !== 0;
}

/** 番号の小さい順。 */
export function listEdges(set: EdgeSet): number[] {
  const edges: number[] = [];
  for (let word = 0; word < EDGE_SET_LENGTH; word += 1) {
    for (let rest = set[word]!; rest !== 0; rest &= rest - 1) {
      edges.push(word * 32 + 31 - Math.clz32(rest & -rest));
    }
  }
  return edges;
}
