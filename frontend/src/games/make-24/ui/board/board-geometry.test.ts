import { make24Operators } from "@/games/make-24/puzzle/operator";
import {
  getMake24BoardHeight,
  getMake24BrickRect,
  getMake24HearthRect,
  getMake24IngotRect,
  getMake24MoveTransform,
  getMake24OperatorRect,
  type Make24BoardRect,
  make24MoldRect,
} from "@/games/make-24/ui/board/board-geometry";

function overlaps(left: Make24BoardRect, right: Make24BoardRect): boolean {
  return (
    left.left < right.left + right.width &&
    right.left < left.left + left.width &&
    left.top < right.top + right.height &&
    right.top < left.top + left.height
  );
}

function contains(outer: Make24BoardRect, inner: Make24BoardRect): boolean {
  return (
    inner.left >= outer.left &&
    inner.top >= outer.top &&
    inner.left + inner.width <= outer.left + outer.width &&
    inner.top + inner.height <= outer.top + outer.height
  );
}

describe.each([4, 2])("札の置き場所が%iつの盤面の配置", (cardPlaceCount) => {
  const slots = Array.from({ length: cardPlaceCount }, (_, index) => index);
  const ingots = slots.map(getMake24IngotRect);
  const operators = make24Operators.map((_, index) =>
    getMake24OperatorRect(index, cardPlaceCount),
  );
  const rects = [make24MoldRect, ...ingots, ...operators];
  const board = {
    left: 0,
    top: 0,
    width: 100,
    height: getMake24BoardHeight(cardPlaceCount),
  };

  test("鋳型・地金・記号が、互いに重ならないこと", () => {
    const overlapping = rects.flatMap((rect, index) =>
      rects.slice(index + 1).filter((other) => overlaps(rect, other)),
    );

    expect(overlapping).toEqual([]);
  });

  test("鋳型と煉瓦が炉の中に、記号が盤面の中に収まること", () => {
    const inHearth = [make24MoldRect, ...slots.map(getMake24BrickRect)].every(
      (rect) => contains(getMake24HearthRect(cardPlaceCount), rect),
    );
    const inBoard = operators.every((rect) => contains(board, rect));

    expect(inHearth).toBe(true);
    expect(inBoard).toBe(true);
  });
});

describe("getMake24MoveTransform", () => {
  const from = { left: 0, top: 0, width: 40, height: 20 };
  const to = { left: 60, top: 30, width: 20, height: 40 };

  test("相手の中心までの距離を、自分の大きさに対する割合で返すこと", () => {
    const transform = getMake24MoveTransform(from, to, 0.5);

    expect(transform).toBe("translate(62.5%, 100%)");
  });
});
