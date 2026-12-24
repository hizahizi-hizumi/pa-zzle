import {
  _private,
  createPictogram,
} from "@/components/GamePictogram/pictogram-material";

describe("ゲームのピクトグラム", () => {
  const knownTones: readonly string[] = ["plate", ..._private.RAISED_TONES];
  const pictograms = import.meta.glob<string>(
    "../../games/*/assets/pictogram.svg",
    { query: "?raw", import: "default", eager: true },
  );

  function listUnknownTones(svg: string): string[] {
    const picture = new DOMParser().parseFromString(
      svg,
      "image/svg+xml",
    ).documentElement;
    return Array.from(
      picture.children,
      (shape) => shape.getAttribute("data-tone") ?? "",
    ).filter((tone) => !knownTones.includes(tone));
  }

  test.each(Object.entries(pictograms))(
    "%s のすべての図形が、質感を付けられる役を持つこと",
    (_, svg) => {
      const unknownTones = listUnknownTones(svg);

      expect(unknownTones).toEqual([]);
    },
  );
});

describe("createPictogram", () => {
  function draw(shapes: string): Element {
    return createPictogram(
      `<svg xmlns="http://www.w3.org/2000/svg">${shapes}</svg>`,
    );
  }

  function hasEdges(picture: Element): boolean {
    return picture.querySelector("rect:not([data-tone])") !== null;
  }

  function listSheenIds(picture: Element): string[] {
    return Array.from(
      picture.querySelectorAll("linearGradient"),
      ({ id }) => id,
    );
  }

  test("浮かせる役に、縁の光と影を付けること", () => {
    const picture = draw('<rect data-tone="silver"/>');

    expect(hasEdges(picture)).toBe(true);
  });

  test.each([
    ["平らに仕上げる役", '<rect data-tone="silver" data-finish="flat"/>'],
    ["板の役", '<rect data-tone="plate"/>'],
  ])("%sには、縁の光と影を付けないこと", (_, shape) => {
    const picture = draw(shape);

    expect(hasEdges(picture)).toBe(false);
  });

  test("使う色の階調だけを、絵の中に用意すること", () => {
    const picture = draw(
      '<rect data-tone="silver"/><rect data-tone="red"/><rect data-tone="plate"/>',
    );
    const ids = listSheenIds(picture);

    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/-silver$/);
    expect(ids[1]).toMatch(/-red$/);
  });

  test("線で描いた形は線を、面で描いた形は面を塗ること", () => {
    const picture = draw(
      '<rect data-tone="silver"/><path data-tone="red" d="M0 0H9" stroke-width="8"/>',
    );
    const face = picture.querySelector<SVGElement>('rect[data-tone="silver"]');
    const line = picture.querySelector<SVGElement>('path[data-tone="red"]');

    expect(face?.style.getPropertyValue("fill")).not.toBe("");
    expect(line?.style.getPropertyValue("stroke")).not.toBe("");
    expect(line?.style.getPropertyValue("fill")).toBe("");
  });

  test("同じ絵を2つ作ると、片方が隠れても塗りが消えないよう、階調の ID を分けること", () => {
    const [first] = listSheenIds(draw('<rect data-tone="silver"/>'));
    const [second] = listSheenIds(draw('<rect data-tone="silver"/>'));

    expect(first).not.toBe(second);
  });
});
