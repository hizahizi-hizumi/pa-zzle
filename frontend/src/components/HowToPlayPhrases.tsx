import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";

type HowToPlayPhrasesProps = {
  text: string;
  // 呼び出し元は text-wrap: wrap を指定する。書体による行の詰め直しがあると短い行の計測が変わる。
  avoidShortLastLine?: boolean;
};

const SHORT_LAST_LINE_CHARS = 8;
// 長い塊で前の行を早く折らないため、まとめる字数に上限を設ける。
const BOUND_PHRASE_MAX_CHARS = 14;

const MIN_PREVIOUS_LINE_RATIO = 0.8;

/**
 * 始め括弧の字形の左の空き（em）から、ほかの字の左の空き（約 0.06em）を除いた幅。
 * アプリの書体（M PLUS 2）の字形を、普通の太さと太字で測った値の小さい方にし、行の頭で括弧の線が本文の列から出ないようにする。
 */
const openingBracketIndents = {
  "「": 0.46,
  "『": 0.41,
  "（": 0.54,
  "【": 0.53,
  "〔": 0.42,
} as const satisfies Record<string, number>;

type OpeningBracket = keyof typeof openingBracketIndents;

function isOpeningBracket(character: string): character is OpeningBracket {
  return Object.hasOwn(openingBracketIndents, character);
}

function findOpeningBracketIndent(phrase: string | undefined): number | null {
  const first = phrase?.charAt(0);
  return first !== undefined && isOpeningBracket(first)
    ? openingBracketIndents[first]
    : null;
}

function countChars(phrase: string | undefined): number {
  return [...(phrase ?? "")].length;
}

function bindLastPhrases(phrases: readonly string[]): string[] {
  let start = phrases.length - 1;
  let chars = countChars(phrases[start]);
  while (start > 0 && chars < SHORT_LAST_LINE_CHARS) {
    const bound = chars + countChars(phrases[start - 1]);
    if (bound > BOUND_PHRASE_MAX_CHARS) {
      break;
    }
    start -= 1;
    chars = bound;
  }
  return [...phrases.slice(0, start), phrases.slice(start).join("")];
}

function leavesShortPreviousLine(bound: HTMLElement): boolean {
  const previous = bound.previousElementSibling;
  const column = bound.parentElement;
  if (
    !(previous instanceof HTMLElement) ||
    column === null ||
    bound.offsetTop <= previous.offsetTop
  ) {
    return false;
  }
  const style = getComputedStyle(column);
  const paddingLeft = Number.parseFloat(style.paddingLeft) || 0;
  const paddingRight = Number.parseFloat(style.paddingRight) || 0;
  const left =
    column.getBoundingClientRect().left + column.clientLeft + paddingLeft;
  const width = column.clientWidth - paddingLeft - paddingRight;
  return (
    previous.getBoundingClientRect().right - left <
    width * MIN_PREVIOUS_LINE_RATIO
  );
}

export function HowToPlayPhrases({
  text,
  avoidShortLastLine = false,
}: HowToPlayPhrasesProps) {
  const split = text.split("/");
  const bound = avoidShortLastLine ? bindLastPhrases(split) : split;
  const binds = bound.length < split.length;

  const [unboundText, setUnboundText] = useState<string | null>(null);
  const unbinds = unboundText === text;
  const lastRef = useRef<HTMLSpanElement>(null);
  const phrases = binds && !unbinds ? bound : split;

  // 行の折れ方は描いた後にしか分からないので、まとめて描いた行を測り、前の行が短くなっていれば、まとめずに描き直す。

  useLayoutEffect(() => {
    const last = lastRef.current;
    const column = last?.parentElement;
    if (!binds || last === null || column === null || column === undefined) {
      return;
    }
    if (!unbinds && leavesShortPreviousLine(last)) {
      setUnboundText(text);
      return;
    }
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const width = column.clientWidth;
    const resizes = new ResizeObserver(() => {
      if (column.clientWidth === width) {
        return;
      }
      if (unbinds) {
        setUnboundText(null);
      } else if (leavesShortPreviousLine(last)) {
        setUnboundText(text);
      }
    });
    resizes.observe(column);
    return () => resizes.disconnect();
  }, [binds, text, unbinds]);

  return phrases.map((phrase, index) => {
    const indent = findOpeningBracketIndent(phrase);
    const nextIndent = findOpeningBracketIndent(phrases[index + 1]);
    // 括弧の負の余白を直前の文節の正の余白で相殺し、行頭だけを詰める。text-spacing-trim との二重適用は避ける。
    const style: CSSProperties = {
      ...(indent === null
        ? {}
        : { marginInlineStart: `-${indent}em`, textSpacingTrim: "space-all" }),
      ...(nextIndent === null ? {} : { marginInlineEnd: `${nextIndent}em` }),
    };
    return (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: 文節は文の中の並び順そのものが識別になる
        key={index}
        ref={index === phrases.length - 1 ? lastRef : undefined}
        className="inline-block"
        style={indent === null && nextIndent === null ? undefined : style}
      >
        {phrase}
      </span>
    );
  });
}
