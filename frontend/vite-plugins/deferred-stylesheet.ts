import type { Plugin } from "vite";

const HEAD_STYLESHEET_PATTERN = /\s*<link rel="stylesheet"[^>]*>/g;

/**
 * `head` の stylesheet は読み終わるまで画面全体の描画を止める。`body` の終わりへ移し、
 * その前にある index.html の読み込み表示を先に描かせる。
 */
export function deferredStylesheet(): Plugin {
  return {
    name: "deferred-stylesheet",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const links = html.match(HEAD_STYLESHEET_PATTERN) ?? [];
        return html
          .replace(HEAD_STYLESHEET_PATTERN, "")
          .replace("</body>", () => `${links.join("").trim()}\n  </body>`);
      },
    },
  };
}
