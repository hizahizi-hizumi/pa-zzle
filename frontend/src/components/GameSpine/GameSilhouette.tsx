import { useLayoutEffect, useRef } from "react";

type GameSilhouetteProps = {
  svg: string;
  isCarriedBetweenScreens: boolean;
};

// 棚には同じ影絵が周の数だけ並ぶので、読み解いた SVG を使い回す。
const parsedSilhouettes = new Map<string, Element>();

function createSilhouette(svg: string): Node {
  let parsed = parsedSilhouettes.get(svg);
  if (parsed === undefined) {
    parsed = new DOMParser().parseFromString(
      svg,
      "image/svg+xml",
    ).documentElement;
    parsedSilhouettes.set(svg, parsed);
  }
  return document.importNode(parsed, true);
}

export function GameSilhouette({
  svg,
  isCarriedBetweenScreens,
}: GameSilhouetteProps) {
  const containerRef = useRef<HTMLSpanElement>(null);

  // 描いた最初の描画から絵が見えるよう、描画の前に入れる。
  useLayoutEffect(() => {
    const container = containerRef.current;
    container?.replaceChildren(createSilhouette(svg));
    return () => container?.replaceChildren();
  }, [svg]);

  return (
    <span
      ref={containerRef}
      aria-hidden="true"
      className="game-spine__silhouette"
      data-screen-shared={isCarriedBetweenScreens ? "silhouette" : undefined}
    />
  );
}
