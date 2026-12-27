import { Fragment, type ReactNode } from "react";

// パッケージの exports に無い場所なので、相対パスで指す。
// biome-ignore lint/style/noRestrictedImports: パッケージの exports にない日本語モデルを参照するため。
import { model } from "../../../node_modules/budoux/module/data/models/ja.js";
// biome-ignore lint/style/noRestrictedImports: パッケージの exports にない Parser 実装を参照するため。
import { Parser } from "../../../node_modules/budoux/module/parser.js";

type PhrasedTextProps = {
  text: string;

  renderPhrase?: (phrase: string) => ReactNode;
};

const parser = new Parser(model);

// iOS Safari は word-break: auto-phrase に対応しないため、文節の切れ目を明示する。親は word-break: keep-all を指定する。
export function PhrasedText({ text, renderPhrase }: PhrasedTextProps) {
  const phrases = parser.parse(text);
  return (
    <>
      {phrases.map((phrase, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 文節は並び順でしか区別できず、同じ文節が2度出ることがある。
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {renderPhrase ? renderPhrase(phrase) : phrase}
        </Fragment>
      ))}
    </>
  );
}
