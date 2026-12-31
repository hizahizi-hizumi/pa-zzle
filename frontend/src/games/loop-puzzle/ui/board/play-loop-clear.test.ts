import {
  loopClearParts,
  playLoopClear,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";
import {
  CLEAR_CHANGE_END_MS,
  CLEAR_CHANGE_MS,
  CLEAR_LEAD_MS,
} from "@/games/play-motion";

describe("playLoopClear", () => {
  let delays: Record<string, number>;

  function createPart(part: string, value: string): SVGElement {
    const element = document.createElementNS("http://www.w3.org/2000/svg", "g");
    element.setAttribute(part, value);
    element.animate = (_, options) => {
      const { delay = 0 } = options as KeyframeAnimationOptions;
      delays[`${part}:${value}`] = Math.round(delay);
      return {
        finished: new Promise(() => {}),
        cancel: vi.fn(),
      } as unknown as Animation;
    };
    return element;
  }

  let figure: SVGSVGElement;

  beforeEach(() => {
    delays = {};
    figure = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    figure.append(
      createPart(loopClearParts.enclosure, ""),
      createPart(loopClearParts.clue, "0.5"),
      createPart(loopClearParts.clue, "0"),
      createPart(loopClearParts.clue, "1"),
      createPart(loopClearParts.leftover, ""),
    );
  });

  test("最後の線が落ち着いてから塗りを広げ、使わなかった点と×を消し始め、輪の中の数字を、塗りの縁が着く時刻に替えること", () => {
    playLoopClear(figure, vi.fn());

    expect(delays).toEqual({
      "data-loop-enclosure:": CLEAR_LEAD_MS,
      "data-loop-clue:0": CLEAR_LEAD_MS,
      "data-loop-clue:0.5": CLEAR_LEAD_MS + CLEAR_CHANGE_MS / 2,
      "data-loop-clue:1": CLEAR_CHANGE_END_MS,
      "data-loop-leftover:": CLEAR_LEAD_MS,
    });
  });
});
