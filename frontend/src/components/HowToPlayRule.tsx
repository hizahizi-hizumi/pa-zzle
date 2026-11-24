import type { ReactNode } from "react";

import {
  type HowToPlayExampleArrangement,
  HowToPlayExamplePanel,
} from "@/components/HowToPlayExamplePanel";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";

type HowToPlayRuleProps = {
  /** 一文。`/` で区切った文節の間でだけ折り返す。 */
  text: string;
  /**
   * 一文に続けて言う文（例外・どれだけ動くかなどの言い足し）。一文を短い主張に保ち、言い足しを本文の文字で一文の下に置く。
   * `/` で区切った文節の間でだけ折り返す。
   */
  note?: string;
  /** 例を `HowToPlayExample` で、できる形、できない形の順に渡す。 */
  examples: ReactNode;
  arrangement?: HowToPlayExampleArrangement;
  /** 文の見出しの段。まとまりの見出しの下に置くときは 4 にする。文字の大きさと太さは段によらない。 */
  headingLevel?: 3 | 4;
  /** 元に戻すボタンを置くか。押せない図だけを並べるときは `false` にする。 */
  resettable?: boolean;
  /** 面に敷く地。`HowToPlayExamplePanel` の `ground`。 */
  ground?: ReactNode;
};

/**
 * 遊び方のルールや操作の例1つ。一文の下に、触れる例か押せない図を背景差だけの面の中に並べる。
 * 一文は、ルールのタブでもまとまりの見出しの下でも同じ強さ（情報のまとまりを示す段）にし、帯の名前とまとまりの見出しより一段退かせて、
 * 例の盤面より文字が主役に見えないようにする。言い足す文は、一文より一段弱い本文の文字で、一文のすぐ下に置く。
 */
export function HowToPlayRule({
  text,
  note,
  examples,
  arrangement = "side-by-side",
  headingLevel = 3,
  resettable = true,
  ground,
}: HowToPlayRuleProps) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <Heading className="text-heading">
          <HowToPlayPhrases text={text} />
        </Heading>
        {note === undefined ? null : (
          <p className="text-body">
            <HowToPlayPhrases text={note} />
          </p>
        )}
      </div>
      <HowToPlayExamplePanel
        arrangement={arrangement}
        resettable={resettable}
        ground={ground}
      >
        {examples}
      </HowToPlayExamplePanel>
    </section>
  );
}
