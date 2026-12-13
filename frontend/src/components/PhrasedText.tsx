import { Fragment, type ReactNode } from "react";

// `budoux` の入口から読むと HTML を扱う部品（linkedom）まで束に入るので、文節に分ける部品と日本語のモデルだけを直接読む。
// パッケージの exports に無い場所なので、相対パスで指す。
// biome-ignore lint/style/noRestrictedImports: 上の理由で、パッケージの中のファイルを相対パスで読む。
import { model } from "../../node_modules/budoux/module/data/models/ja.js";
// biome-ignore lint/style/noRestrictedImports: 同上。
import { Parser } from "../../node_modules/budoux/module/parser.js";

type PhrasedTextProps = {

  text: string;

  renderPhrase?: (phrase: string) => ReactNode;
};

const parser = new Parser(model);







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
