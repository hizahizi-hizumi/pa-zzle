import "@/app/shell/game-introduction.css";

/** 登場が開き始めてから、次の画面へ入れ替え始めるまで。影絵と名前も、この間に収まる。 */
const SHOWN_MS = 460;

export type GameIntroduction = {
  shown: Promise<void>;
  skip: () => void;
  remove: () => void;
};

export function toViewportInset({ top, right, bottom, left }: DOMRect): string {
  return [top, window.innerWidth - right, window.innerHeight - bottom, left]
    .map((distance) => `${Math.max(0, distance)}px`)
    .join(" ");
}

function createPart(name: string, ...children: (Node | string)[]): HTMLElement {
  const part = document.createElement("div");
  part.className = `game-introduction__${name}`;
  part.append(...children);
  return part;
}

export function introduceGame(spine: HTMLElement): GameIntroduction {
  const introduction = document.createElement("div");
  introduction.className = "game-introduction font-ui";
  introduction.setAttribute("aria-hidden", "true");
  introduction.style.setProperty(
    "--game-color",
    spine.style.getPropertyValue("--game-color"),
  );
  introduction.style.setProperty(
    "--game-introduction-shown-duration",
    `${SHOWN_MS}ms`,
  );
  introduction.style.setProperty(
    "--game-introduction-from",
    toViewportInset(spine.getBoundingClientRect()),
  );
  const silhouette = spine.querySelector(".game-spine__silhouette > svg");
  const name = spine.querySelector(".game-spine__name")?.textContent ?? "";
  introduction.append(
    createPart(
      "silhouette",
      ...(silhouette === null ? [] : [silhouette.cloneNode(true)]),
    ),
    createPart("name", name),
    createPart("color"),
  );
  document.body.append(introduction);

  let markShown: (() => void) | undefined;
  const shown = new Promise<void>((resolve) => {
    markShown = resolve;
  });
  const timer = window.setTimeout(() => markShown?.(), SHOWN_MS);
  function skip() {
    window.clearTimeout(timer);
    markShown?.();
  }
  return { shown, skip, remove: () => introduction.remove() };
}
