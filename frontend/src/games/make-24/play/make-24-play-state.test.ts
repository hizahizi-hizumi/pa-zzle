import {
  type Make24PlayState,
  make24PlayStateCodec,
} from "@/games/make-24/play/make-24-play-state";
import { _private } from "@/games/make-24/play/use-make-24-play";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import { combineMake24SessionCards } from "@/games/make-24/session/session";

const initial = _private.createPlayState(
  selectMake24ProblemForDifficulty("1", "make-24-play-state"),
  1_000,
);
const combined: Make24PlayState = {
  ...initial,
  session: combineMake24SessionCards(
    initial.session,
    { firstIndex: 0, operator: "add", secondIndex: 1 },
    2_000,
  ).session,
};

function saveAsJson(state: Make24PlayState) {
  return JSON.parse(JSON.stringify(make24PlayStateCodec.serialize(state)));
}

describe("make24PlayStateCodec", () => {
  test("合わせて空いた場所のある盤面と、その前の盤面を読み戻せること", () => {
    const restored = make24PlayStateCodec.deserialize(
      saveAsJson(combined),
      initial,
    );

    expect(restored).toEqual(combined);
  });

  test("札として読めない盤面を受け入れないこと", () => {
    const saved = saveAsJson(combined);
    saved.session.puzzleState = JSON.stringify([{ value: 3 }]);

    expect(() => make24PlayStateCodec.deserialize(saved, initial)).toThrow();
  });
});
