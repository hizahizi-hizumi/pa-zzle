import {
  countMissingMatchsticks,
  createMatchstickDigitCell,
  type MatchstickCell,
  type MatchstickDigitSlot,
} from "@/games/matchstick/puzzle/board";
import {
  listMatchstickCharacterCells,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";

const digits = [..."0123456789"];
const operators = [..."+-="];

/** 1つの字を別の字に変えるときに、取る棒と足す棒の数。`text` は、変えた後の字の読み方。 */
type CharacterChange = { text: string; removed: number; added: number };

type CharacterChanges = ReadonlyMap<string, readonly CharacterChange[]>;

/** アプリは認めないが、人がそう読むかもしれない数字の字の形。 */
const lenientDigitCells: readonly (readonly [
  text: string,
  shapes: readonly (readonly MatchstickDigitSlot[])[],
])[] = [
  ["", [[]]],
  ["11", [["upper-left", "upper-right", "lower-left", "lower-right"]]],
  ["-", [["top"], ["middle"], ["bottom"]]],
  [
    "=",
    [
      ["top", "middle"],
      ["middle", "bottom"],
      ["top", "bottom"],
    ],
  ],
  // 上半分か下半分だけで、同じ形に書いた小さい数字。
  [
    "0",
    [
      ["top", "upper-left", "upper-right", "middle"],
      ["middle", "lower-left", "lower-right", "bottom"],
    ],
  ],
  ["1", [["upper-left"], ["upper-right"], ["lower-left"], ["lower-right"]]],
  [
    "7",
    [
      ["top", "upper-right"],
      ["middle", "lower-right"],
    ],
  ],
];

const lenientTextBySticks = new Map(
  lenientDigitCells.flatMap(([text, shapes]) =>
    shapes.map((shape) => [createMatchstickDigitCell(shape).sticks, text]),
  ),
);

/** 人がそう読むかもしれない字。どの読み方も無ければ `null`。 */
export function readLenientMatchstickCell(cell: MatchstickCell): string | null {
  return (
    readMatchstickEquation([cell]) ??
    (cell.kind === "digit"
      ? (lenientTextBySticks.get(cell.sticks) ?? null)
      : cell.sticks === 0
        ? ""
        : null)
  );
}

function createChange(
  from: MatchstickCell,
  to: MatchstickCell,
  text: string,
): CharacterChange {
  return {
    text,
    removed: countMissingMatchsticks([from], [to]),
    added: countMissingMatchsticks([to], [from]),
  };
}

/** 同じ読み方で、取る棒と足す棒の数も同じ変え方は、1つにまとめる。 */
function listDistinctChanges(
  changes: readonly CharacterChange[],
): CharacterChange[] {
  return [
    ...new Map(
      changes.map((change) => [
        `${change.text}:${change.removed}:${change.added}`,
        change,
      ]),
    ).values(),
  ];
}

/** `plain` はふつうの形の字だけ、`readable` はアプリが認める形、`lenient` は人がそう読むかもしれない形まで。 */
type ShapeScope = "plain" | "readable" | "lenient";

function listCharacterChanges(
  character: string,
  scope: ShapeScope,
): CharacterChange[] {
  const [from] = listMatchstickCharacterCells(character);
  if (from === undefined) {
    throw new RangeError(`Matchsticks cannot write "${character}"`);
  }
  const changes = (digits.includes(character) ? digits : operators).flatMap(
    (text) =>
      listMatchstickCharacterCells(text)
        .slice(0, scope === "plain" ? 1 : undefined)
        .map((to) => createChange(from, to, text)),
  );
  if (scope !== "lenient") {
    return listDistinctChanges(changes);
  }
  const lenientChanges =
    from.kind === "digit"
      ? lenientDigitCells.flatMap(([text, shapes]) =>
          shapes.map((shape) =>
            createChange(from, createMatchstickDigitCell(shape), text),
          ),
        )
      : [createChange(from, { ...from, sticks: 0 }, "")];
  return listDistinctChanges([...changes, ...lenientChanges]);
}

function createCharacterChanges(scope: ShapeScope): CharacterChanges {
  return new Map(
    [...digits, ...operators].map((character) => [
      character,
      listCharacterChanges(character, scope),
    ]),
  );
}

const plainChanges = createCharacterChanges("plain");
const readableChanges = createCharacterChanges("readable");
const lenientChanges = createCharacterChanges("lenient");

/** 棒を1本から `moveLimit` 本まで動かして書ける字の並びを、動かす本数の少ない順に、本数ごとに分ける。 */
function listReachableTexts(
  startEquation: string,
  moveLimit: number,
  changes: CharacterChanges,
): Set<string>[] {
  const options = [...startEquation].map((character) =>
    (changes.get(character) ?? []).filter(
      ({ removed, added }) => removed <= moveLimit && added <= moveLimit,
    ),
  );
  const textsByMovedCount = Array.from(
    { length: moveLimit + 1 },
    () => new Set<string>(),
  );

  function visit(index: number, text: string, removed: number, added: number) {
    const cellOptions = options[index];
    if (cellOptions === undefined) {
      if (removed === added) {
        textsByMovedCount[removed]!.add(text);
      }
      return;
    }
    for (const change of cellOptions) {
      const nextRemoved = removed + change.removed;
      const nextAdded = added + change.added;
      if (nextRemoved <= moveLimit && nextAdded <= moveLimit) {
        visit(index + 1, text + change.text, nextRemoved, nextAdded);
      }
    }
  }

  visit(0, "", 0, 0);
  return textsByMovedCount.slice(1);
}

/**
 * 棒を1本から `moveLimit` 本まで動かして書ける式を、動かす本数の少ない順に、本数ごとに分ける。計算が合うかは問わない。
 * `05` のように0で始まる数も、人は数と読むので含める。
 */
export function listReadableMatchstickEquations(
  startEquation: string,
  moveLimit: number,
): string[][] {
  return listReachableTexts(startEquation, moveLimit, readableChanges).map(
    (texts) => [...texts].filter((text) => text.split("=").length === 2),
  );
}

/** ちょうど `moveLimit` 本を動かして、ふつうの形の字だけで書ける式。計算が合うかは問わず、0で始まる数の入った式は除く。 */
export function listPlainMatchstickEquations(
  startEquation: string,
  moveLimit: number,
): string[] {
  const texts = listReachableTexts(startEquation, moveLimit, plainChanges);
  return [...(texts.at(-1) ?? [])].filter(
    (text) => text.split("=").length === 2 && !/(?<!\d)0\d/.test(text),
  );
}

const lenientSidePattern = /^[+-]?\d+(?:[+-]\d+)*$/;

function calculateLenientSide(side: string): number | null {
  return lenientSidePattern.test(side)
    ? side.match(/[+-]?\d+/g)!.reduce((sum, term) => sum + Number(term), 0)
    : null;
}

/** 0で始まる数と、先頭に符号のある数も数と読み、「＝」が2つ以上あれば、全部が等しいかを調べる。 */
export function isCorrectLenientEquation(text: string): boolean {
  const values = text.split("=").map(calculateLenientSide);
  return (
    values.length > 1 &&
    values[0] !== null &&
    values.every((value) => value === values[0])
  );
}

/** 字が消える・記号が消えて数がつながるなど、アプリが認めない読み方も含めて、正しいと読める並び。 */
export function listLenientMatchstickSolutions(
  startEquation: string,
  moveLimit: number,
): ReadonlySet<string> {
  return new Set(
    listReachableTexts(startEquation, moveLimit, lenientChanges).flatMap(
      (texts) => [...texts].filter(isCorrectLenientEquation),
    ),
  );
}
