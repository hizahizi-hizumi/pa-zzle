import type { HowToPlayVerdictLabels } from "@/components/HowToPlayVerdict";
import type { NumberSnakeNumbers } from "@/games/number-snake/puzzle/board";
import { listNumberSnakeLinks } from "@/games/number-snake/puzzle/rules";
import {
  countNumberSnakeNeighborCells,
  hasCrossedNumberSnakePath,
  hasSeparatedNumberSnakeNumbers,
  listNumberSnakeNumbersFitting,
} from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/example-board";
import type { NumberSnakeExampleTopic } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog/figure-boards";

export type NumberSnakeExampleCaption =
  | {
      type: "verdict";
      verdict: "allowed" | "disallowed" | "incomplete";
      labels: HowToPlayVerdictLabels;
      ruleReason?: string;
    }
  /** 良し悪しを付けず、`words` のうち `shown` の1つで盤面に起きていることを言う。 */
  | { type: "words"; words: readonly string[]; shown: string };

const SEPARATED_LABEL = "離れている";
const REDDENED_LABEL = "離れた数字が赤い";
/** 途中の数字の前と次に要るマスの数。 */
const NEIGHBOR_CELL_COUNT = 2;

function describeWords<Key extends string>(
  words: Readonly<Record<Key, string>>,
  shown: Key,
): NumberSnakeExampleCaption {
  return {
    type: "words",
    words: Object.values<string>(words),
    shown: words[shown],
  };
}

function describeLinked(
  size: number,
  numbers: NumberSnakeNumbers,
): NumberSnakeExampleCaption {
  const connected = listNumberSnakeLinks(size, numbers).some(
    ({ state }) => state === "connected",
  );
  return {
    type: "verdict",
    verdict: hasSeparatedNumberSnakeNumbers(size, numbers)
      ? "disallowed"
      : connected
        ? "allowed"
        : "incomplete",
    labels: { allowed: "隣り合っている", disallowed: SEPARATED_LABEL },
  };
}

function describeFilled(
  size: number,
  numbers: NumberSnakeNumbers,
): NumberSnakeExampleCaption {
  const labels = { allowed: "全部入った", disallowed: SEPARATED_LABEL };
  if (hasSeparatedNumberSnakeNumbers(size, numbers)) {
    return { type: "verdict", verdict: "disallowed", labels };
  }
  const emptyCount = numbers.filter((number) => number === null).length;
  return emptyCount === 0
    ? { type: "verdict", verdict: "allowed", labels }
    : {
        type: "verdict",
        verdict: "incomplete",
        labels,
        ruleReason: `空きが${emptyCount}マス`,
      };
}

function describeCrossed(
  size: number,
  numbers: NumberSnakeNumbers,
): NumberSnakeExampleCaption {
  return {
    type: "verdict",
    verdict: hasSeparatedNumberSnakeNumbers(size, numbers)
      ? "disallowed"
      : hasCrossedNumberSnakePath(size, numbers)
        ? "allowed"
        : "incomplete",
    labels: { allowed: "交わってつながる", disallowed: SEPARATED_LABEL },
  };
}

function describeReddened(
  size: number,
  numbers: NumberSnakeNumbers,
  {
    number,
    cellIndex,
    situation,
  }: Extract<NumberSnakeExampleTopic, { type: "reddened" }>,
): NumberSnakeExampleCaption {
  const foundCellIndex = numbers.indexOf(number);
  const unchanged = (foundCellIndex < 0 ? null : foundCellIndex) === cellIndex;
  return describeWords(
    { situation, separated: REDDENED_LABEL, clear: "赤い数字は無い" },
    hasSeparatedNumberSnakeNumbers(size, numbers)
      ? "separated"
      : unchanged
        ? "situation"
        : "clear",
  );
}

function describeFitting(
  size: number,
  numbers: NumberSnakeNumbers,
  {
    cellIndex,
    place,
    number,
  }: Extract<NumberSnakeExampleTopic, { type: "fitting" }>,
): NumberSnakeExampleCaption {
  const words = {
    fitting: `${place}に入るのは${number}だけ`,
    none: `${place}に入る数字が無い`,
    placed: `${place}に${number}が入った`,
    separated: REDDENED_LABEL,
  };
  if (hasSeparatedNumberSnakeNumbers(size, numbers)) {
    return describeWords(words, "separated");
  }
  if (numbers[cellIndex] !== null) {
    return describeWords(words, "placed");
  }
  return describeWords(
    words,
    listNumberSnakeNumbersFitting(size, numbers, cellIndex).length > 0
      ? "fitting"
      : "none",
  );
}

function describeNeighboring(
  size: number,
  numbers: NumberSnakeNumbers,
  number: number,
): NumberSnakeExampleCaption {
  const cellCount = countNumberSnakeNeighborCells(size, numbers, number);
  const countLabel = `${number}の隣に${cellCount ?? 0}マス`;
  const separated = hasSeparatedNumberSnakeNumbers(size, numbers);
  return {
    type: "verdict",
    verdict:
      cellCount === null
        ? "incomplete"
        : separated || cellCount < NEIGHBOR_CELL_COUNT
          ? "disallowed"
          : "allowed",
    labels: {
      allowed: countLabel,
      disallowed: separated ? SEPARATED_LABEL : countLabel,
    },
  };
}

/** 例の下に添える言葉を、今の盤面から決める。 */
export function describeNumberSnakeExample(
  topic: NumberSnakeExampleTopic,
  size: number,
  numbers: NumberSnakeNumbers,
): NumberSnakeExampleCaption {
  switch (topic.type) {
    case "linked":
      return describeLinked(size, numbers);
    case "filled":
      return describeFilled(size, numbers);
    case "crossed":
      return describeCrossed(size, numbers);
    case "reddened":
      return describeReddened(size, numbers, topic);
    case "fitting":
      return describeFitting(size, numbers, topic);
    case "neighboring":
      return describeNeighboring(size, numbers, topic.number);
  }
}
