import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { PARKING_JAM_DISPLAY_NAME } from "@/games/parking-jam/display-name";
import type { ParkingJamDirection } from "@/games/parking-jam/puzzle/board";
import {
  type ParkingJamTutorialBoardState,
  type ParkingJamTutorialRuleId,
  parkingJamTutorial,
} from "@/games/parking-jam/tutorial/tutorial";
import {
  _private,
  ParkingJamTutorial,
} from "@/games/parking-jam/ui/ParkingJamTutorial";
import {
  completeTutorial,
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";
import { playRefusalNudge } from "@/lib/motion";

vi.mock("@/lib/motion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/motion")>()),
  playRefusalNudge: vi.fn(),
}));

type Progress = TutorialProgress<
  ParkingJamTutorialRuleId,
  ParkingJamTutorialBoardState
>;

const vehicleLabels = {
  a: "横向きの車 行4 列4",
  b: "横向きの車 行6 列2",
  c: "横向きの車 行5 列1",
  d: "縦向きの車 行1 列2",
  e: "横向きの車 行2 列5",
  f: "横向きの車 行1 列5",
  g: "横向きの車 行3 列1",
  h: "横向きの車 行3 列4",
} as const;

type VehicleId = keyof typeof vehicleLabels;

type ArrowKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

type VehicleMove = readonly [VehicleId, ArrowKey];

const keyDirections = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
} as const satisfies Record<ArrowKey, ParkingJamDirection>;

const stepMoves = [
  ["a", "ArrowRight"],
  ["b", "ArrowRight"],
  ["c", "ArrowLeft"],
  ["d", "ArrowUp"],
] as const satisfies readonly VehicleMove[];

const remainingMoves = [
  ["e", "ArrowLeft"],
  ["f", "ArrowLeft"],
  ["g", "ArrowLeft"],
] as const satisfies readonly VehicleMove[];

const lastMove = ["h", "ArrowLeft"] as const satisfies VehicleMove;

function performAll(progress: Progress, moves: readonly VehicleMove[]) {
  return moves.reduce(
    (current, [vehicleId, key]) =>
      performTutorialAction(parkingJamTutorial, current, {
        vehicleId,
        direction: keyDirections[key],
      }),
    progress,
  );
}

const playingProgress = finishTutorialIntro(startTutorial(parkingJamTutorial));
const roadStepProgress = performAll(playingProgress, stepMoves.slice(0, 1));
const pillarStepProgress = performAll(playingProgress, stepMoves.slice(0, 2));
const carStepProgress = performAll(playingProgress, stepMoves.slice(0, 3));
const releasedProgress = performAll(playingProgress, stepMoves);
const beforeSolvedProgress = performAll(releasedProgress, remainingMoves);
const completedProgress = completeTutorial(
  performAll(beforeSolvedProgress, [lastMove]),
);

const exitStepHoldMs = _private.STEP_RESULT_HOLD_MS;

const longIdleMs = 10000;

const introEnoughMs = 8000;

const firstHeadline = "車を出したい向きへ スワイプします";
const roadHeadline = "出口のある向きへ出します";
const pillarHeadline = "柱にはぶつかります 柱のない向きへ出します";
const carHeadline =
  "柱だけでなくほかの車にもぶつかります ぶつかる車を先に出します";
const freePlayHeadline = "残りの車も出してみましょう";
const noRoadHeadline = "この先に出口はありません";
const oppositeDetail = "反対の向きへ出します";
const clearTheWayText = "左の車を先に出します";
const hintHeadline = "この車を先に出します";
const missNotice = "これからは出られない向きへ 動かすとミスになります";
const freePlayDetail = "本番は出られない向きへ 動かすとミスになります";
const goalCaption = "駐車場を空にすると完成です";
const purposeText = "駐車場の車を すべて外へ出すパズルです";
const recapLabels = [
  "車は前か後ろへ出します",
  "出口のある向きへ出します",
  "柱のない向きへ出します",
  "ぶつかる車を先に出します",
];

afterEach(() => {
  cleanup();
  vi.mocked(playRefusalNudge).mockClear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function stubReducedMotion(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true }) as MediaQueryList),
  );
}

function advanceTime(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: PARKING_JAM_DISPLAY_NAME });
}

function queryStartButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "はじめる" });
}

function queryVehicle(vehicleId: VehicleId): HTMLElement | null {
  return within(screen.getByRole("main")).queryByLabelText(
    vehicleLabels[vehicleId],
  );
}

function moveVehicle([vehicleId, key]: VehicleMove): void {
  const vehicle = queryVehicle(vehicleId);
  if (!vehicle) {
    throw new Error(`車 ${vehicleId} がない`);
  }
  fireEvent.keyDown(vehicle, { key });
}

function getCuedVehicles(): string[] {
  return Array.from(
    screen.getByRole("main").querySelectorAll("[data-vehicle-mark]"),
    (mark) => mark.getAttribute("data-vehicle-mark") ?? "",
  );
}

function getPointerSwipe(): string | null {
  const pointer = screen
    .getByRole("main")
    .querySelector('[data-tutorial-cue="pointer"]');
  if (!pointer) {
    throw new Error("指がない");
  }
  return pointer.getAttribute("data-swipe");
}

function queryRecall(): Element | null {
  return screen.getByRole("main").querySelector('[data-tutorial-cue="recall"]');
}

function getSpotlitTargets(): string[] {
  return Array.from(
    screen.getByRole("main").querySelectorAll("[data-spotlight-target]"),
    (placement) => placement.getAttribute("data-spotlight-target") ?? "",
  );
}

function queryHintButton(): HTMLElement | null {
  return within(getScreen()).queryByRole("button", { name: "ヒント" });
}

function querySpotlightArea(): Element | null {
  return screen
    .getByRole("main")
    .querySelector("[data-tutorial-spotlight-area]");
}

function getScrim(): Element | null {
  return document.querySelector("[data-tutorial-focus-scrim]");
}

function getProgressValue(): string | null {
  return within(getScreen())
    .getByRole("progressbar", { name: "チュートリアルの進み具合" })
    .getAttribute("aria-valuenow");
}

function getRecapTexts(): string[] {
  return within(within(getScreen()).getByRole("list", { name: "覚えたルール" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent ?? "");
}

describe("ParkingJamTutorial", () => {
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let playStart: TutorialPlayStart;

  function renderTutorial(initialProgress?: Progress) {
    return render(
      <ParkingJamTutorial
        open={true}
        playStart={playStart}
        initialProgress={initialProgress}
        onClose={onClose}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onClose = vi.fn<() => void>();
    playStart = { difficulty: "2", onStart: vi.fn<() => void>() };
  });

  describe("入口を見せる場合", () => {
    beforeEach(() => {
      renderTutorial();
    });

    test("開くと、何をするパズルかと、車を出していく前の駐車場を、ゴールの一言と一緒に見せ、進み具合を0にしておくこと", () => {
      const purpose = screen.queryByText(purposeText);
      const caption = screen.queryByText(goalCaption);
      const vehicle = queryVehicle("a");
      const progress = getProgressValue();

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(vehicle).not.toBeNull();
      expect(progress).toBe("0");
    });

    test("待つと、車をすべて出し終えた空の駐車場を見せ、はじめるを待つこと", () => {
      advanceTime(introEnoughMs);

      const vehicle = queryVehicle("a");
      const startButton = queryStartButton();

      expect(vehicle).toBeNull();
      expect(startButton).not.toBeNull();
    });

    test("車を押しても、手順へ飛ばずに、ゴールの一言のまま、はじめるを待つこと", () => {
      fireEvent.pointerDown(queryVehicle("a") as HTMLElement);

      const caption = screen.queryByText(goalCaption);
      const startButton = queryStartButton();
      const cued = getCuedVehicles();

      expect(caption).not.toBeNull();
      expect(startButton).not.toBeNull();
      expect(cued).toEqual([]);
    });

    test("はじめるを押すと、車の停まった始めの盤面で最初の手順の一言と印を出すこと", () => {
      fireEvent.click(queryStartButton() as HTMLElement);

      const headline = screen.queryByText(firstHeadline);
      const vehicle = queryVehicle("h");
      const cued = getCuedVehicles();

      expect(headline).not.toBeNull();
      expect(vehicle).not.toBeNull();
      expect(cued).toEqual(["a"]);
    });
  });

  describe("操作を教える手順の場合", () => {
    let view: ReturnType<typeof renderTutorial>;

    beforeEach(() => {
      view = renderTutorial(playingProgress);
    });

    test("車の停まった始めの盤面で、最初に動かす車を、手前の道路へ滑る指で示し、進み具合を0にしておくこと", () => {
      const headline = screen.queryByText(firstHeadline);
      const vehicle = queryVehicle("h");
      const cued = getCuedVehicles();
      const swipe = getPointerSwipe();
      const progress = getProgressValue();

      expect(headline).not.toBeNull();
      expect(vehicle).not.toBeNull();
      expect(cued).toEqual(["a"]);
      expect(swipe).toBe("right");
      expect(progress).toBe("0");
    });

    test("決め手が無いので盤面を覆わず、手を引いているのでヒントを出さないこと", () => {
      const scrim = getScrim();
      const area = querySpotlightArea();
      const spotlit = getSpotlitTargets();
      const hintButton = queryHintButton();

      expect(scrim).toBeNull();
      expect(area).toBeNull();
      expect(spotlit).toEqual([]);
      expect(hintButton).toBeNull();
    });

    test("印の無い車を動かすと、受け付けずに、一言を変えないまま印の線を濃くし直すこと", () => {
      moveVehicle(["g", "ArrowLeft"]);

      const vehicle = queryVehicle("g");
      const headline = screen.queryByText(firstHeadline);
      const recall = queryRecall();
      const cued = getCuedVehicles();

      expect(vehicle).not.toBeNull();
      expect(headline).not.toBeNull();
      expect(recall).not.toBeNull();
      expect(cued).toEqual(["a"]);
    });

    test("印の車を出すと、出ていく間は前の一言のまま印を消して進み具合を進め、出ていき終えると、次のルールの一言と道路のある向きへ滑る指を出し、盤面の中を覆って、印の車とその手を決める縁石を残すこと", () => {
      moveVehicle(stepMoves[0]);
      const heldHeadline = screen.queryByText(firstHeadline);
      const heldCued = getCuedVehicles();
      const heldProgress = getProgressValue();
      advanceTime(exitStepHoldMs);

      const headline = screen.queryByText(roadHeadline);
      const cued = getCuedVehicles();
      const swipe = getPointerSwipe();
      const area = querySpotlightArea();
      const spotlit = getSpotlitTargets();

      expect(heldHeadline).not.toBeNull();
      expect(heldCued).toEqual([]);
      expect(heldProgress).toBe("13");
      expect(headline).not.toBeNull();
      expect(cued).toEqual(["b"]);
      expect(swipe).toBe("right");
      expect(area).not.toBeNull();
      expect(spotlit).toEqual(["vehicle-b", "curb-left"]);
    });

    test("閉じるを押すと、閉じる操作を知らせること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "閉じる" }),
      );

      expect(onClose).toHaveBeenCalledOnce();
    });

    describe("閉じた場合", () => {
      beforeEach(() => {
        fireEvent.click(
          within(getScreen()).getByRole("button", { name: "閉じる" }),
        );
        view.rerender(
          <ParkingJamTutorial
            open={false}
            playStart={playStart}
            initialProgress={playingProgress}
            onClose={onClose}
          />,
        );
      });

      test("開き直すと、入口から始めること", () => {
        view.rerender(
          <ParkingJamTutorial
            open={true}
            playStart={playStart}
            initialProgress={playingProgress}
            onClose={onClose}
          />,
        );

        const caption = screen.queryByText(goalCaption);

        expect(caption).not.toBeNull();
      });
    });

    describe("印の無い車を一度触った後の場合", () => {
      let firstRecall: Element | null;

      beforeEach(() => {
        moveVehicle(["g", "ArrowLeft"]);
        firstRecall = queryRecall();
      });

      test("続けて触るたびに、印の線を濃くし直すこと", () => {
        moveVehicle(["c", "ArrowLeft"]);

        const secondRecall = queryRecall();

        expect(firstRecall).not.toBeNull();
        expect(secondRecall).not.toBeNull();
        expect(secondRecall).not.toBe(firstRecall);
      });
    });

    describe("最初の手順の車を出した直後の場合", () => {
      beforeEach(() => {
        moveVehicle(stepMoves[0]);
      });

      test("出ていく間は、次の手順の車を動かしても受け付けないこと", () => {
        moveVehicle(stepMoves[1]);

        const vehicle = queryVehicle("b");
        const headline = screen.queryByText(firstHeadline);

        expect(vehicle).not.toBeNull();
        expect(headline).not.toBeNull();
      });
    });
  });

  describe("道路のルールの手順の場合", () => {
    beforeEach(() => {
      renderTutorial(roadStepProgress);
    });

    test("進む先に道路がない向きへ動かすと、出さずに、本番と同じく寄せて、道路がないことと反対の向きへ出すことを言うこと", () => {
      moveVehicle(["b", "ArrowLeft"]);

      const vehicle = queryVehicle("b");
      const [[shaken, shake] = []] = vi.mocked(playRefusalNudge).mock.calls;
      const headline = screen.queryByText(noRoadHeadline);
      const detail = screen.queryByText(oppositeDetail);
      const cued = getCuedVehicles();

      expect(vehicle?.contains(shaken ?? null)).toBe(true);
      expect(shake?.toward).toEqual({ x: -1, y: 0 });
      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(cued).toEqual(["b"]);
    });

    test("道路のある向きへ出すと、次のルールの一言と、柱のない向きへ滑る指へ進み、印の車とその手を決める柱を残すこと", () => {
      moveVehicle(stepMoves[1]);
      advanceTime(exitStepHoldMs);

      const headline = screen.queryByText(pillarHeadline);
      const cued = getCuedVehicles();
      const swipe = getPointerSwipe();
      const spotlit = getSpotlitTargets();

      expect(headline).not.toBeNull();
      expect(cued).toEqual(["c"]);
      expect(swipe).toBe("left");
      expect(spotlit).toEqual(["vehicle-c", "fixed-area-4-4"]);
    });
  });

  describe("柱のルールの手順の場合", () => {
    beforeEach(() => {
      renderTutorial(pillarStepProgress);
    });

    test("柱へ動かすと、柱にぶつかったことを言い、残す物を変えないこと", () => {
      moveVehicle(["c", "ArrowRight"]);

      const headline = screen.queryByText("柱にぶつかりました");
      const spotlit = getSpotlitTargets();

      expect(headline).not.toBeNull();
      expect(spotlit).toEqual(["vehicle-c", "fixed-area-4-4"]);
    });
  });

  describe("ほかの車のルールの手順の場合", () => {
    beforeEach(() => {
      renderTutorial(carStepProgress);
    });

    test("塞いでいる車に印と上へ滑る指を付け、その車と、塞がれた車と、印の車が下へ出るとぶつかる車を残すこと", () => {
      const headline = screen.queryByText(carHeadline);
      const cued = getCuedVehicles();
      const swipe = getPointerSwipe();
      const spotlit = getSpotlitTargets();

      expect(headline).not.toBeNull();
      expect(cued).toEqual(["d"]);
      expect(swipe).toBe("up");
      expect(spotlit).toEqual(["vehicle-d", "vehicle-e", "vehicle-g"]);
    });

    test("ほかの車がある向きへ動かすと、ほかの車にぶつかったことを言い、ぶつかった車も残すこと", () => {
      moveVehicle(["d", "ArrowDown"]);

      const headline = screen.queryByText("ほかの車にぶつかりました");
      const spotlit = getSpotlitTargets();

      expect(headline).not.toBeNull();
      expect(spotlit).toEqual(["vehicle-d", "vehicle-e", "vehicle-g"]);
    });

    test("塞いでいる車を出すと、出ていき終えてから手を離し、覆いを外すこと", () => {
      moveVehicle(stepMoves[3]);
      advanceTime(exitStepHoldMs);

      const headline = screen.queryByText(freePlayHeadline);
      const scrim = getScrim();
      const spotlit = getSpotlitTargets();

      expect(headline).not.toBeNull();
      expect(scrim).toBeNull();
      expect(spotlit).toEqual([]);
    });

    describe("塞いでいる車を出した直後の場合", () => {
      beforeEach(() => {
        moveVehicle(stepMoves[3]);
      });

      test("出ていく間は、塞がれていた車を動かしても受け付けず、手順の一言のまま覆いを外すこと", () => {
        moveVehicle(["e", "ArrowLeft"]);

        const vehicle = queryVehicle("e");
        const headline = screen.queryByText(carHeadline);
        const scrim = getScrim();
        const spotlit = getSpotlitTargets();

        expect(vehicle).not.toBeNull();
        expect(headline).not.toBeNull();
        expect(scrim).toBeNull();
        expect(spotlit).toEqual([]);
      });
    });
  });

  describe("手順を終えた場合", () => {
    beforeEach(() => {
      renderTutorial(releasedProgress);
    });

    test("残りを出すことと、本番では出られない向きへ動かすとミスになることを伝え、手が止まっても印を出さずに、ヒントを出せるようにすること", () => {
      advanceTime(longIdleMs);

      const headline = screen.queryByText(freePlayHeadline);
      const detail = screen.queryByText(freePlayDetail);
      const cued = getCuedVehicles();
      const spotlit = getSpotlitTargets();
      const hintButton = queryHintButton();

      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(cued).toEqual([]);
      expect(spotlit).toEqual([]);
      expect(hintButton).not.toBeNull();
    });

    test("ヒントを押すと、塞いでいる車を、向きを示さずに押す指で示し、その車と塞がれた車を残して、先に出すことを言うこと", () => {
      fireEvent.click(queryHintButton() as HTMLElement);

      const cued = getCuedVehicles();
      const swipe = getPointerSwipe();
      const spotlit = getSpotlitTargets();
      const headline = screen.queryByText(hintHeadline);
      const hintButton = queryHintButton();

      expect(cued).toEqual(["g"]);
      expect(swipe).toBeNull();
      expect(spotlit).toEqual(["vehicle-g", "vehicle-h"]);
      expect(headline).not.toBeNull();
      expect(hintButton).toBeNull();
    });

    test("ほかの車がある向きへ動かすと、本番と同じく寄せ、ぶつかったものと、ぶつかる車を先に出すことを言うこと", () => {
      moveVehicle(["h", "ArrowLeft"]);

      const vehicle = queryVehicle("h");
      const [[shaken, shake] = []] = vi.mocked(playRefusalNudge).mock.calls;
      const headline = screen.queryByText("ほかの車にぶつかりました");
      const detail = screen.queryByText(clearTheWayText);
      const spotlit = getSpotlitTargets();

      expect(vehicle?.contains(shaken ?? null)).toBe(true);
      expect(shake?.toward).toEqual({ x: -1, y: 0 });
      expect(headline).not.toBeNull();
      expect(detail).not.toBeNull();
      expect(spotlit).toEqual(["vehicle-h", "vehicle-g"]);
    });

    describe("ヒントを押した後の場合", () => {
      beforeEach(() => {
        fireEvent.click(queryHintButton() as HTMLElement);
      });

      test("次の手で、手がかりを消すこと", () => {
        moveVehicle(["e", "ArrowLeft"]);

        const cued = getCuedVehicles();
        const spotlit = getSpotlitTargets();
        const headline = screen.queryByText(freePlayHeadline);

        expect(cued).toEqual([]);
        expect(spotlit).toEqual([]);
        expect(headline).not.toBeNull();
      });
    });
  });

  describe("残りが1台の場合", () => {
    beforeEach(() => {
      renderTutorial(beforeSolvedProgress);
    });

    test("出し終えると、ミスの数え方を伝え、覚えたルールを並べ、進み具合を満たすこと", () => {
      moveVehicle(lastMove);

      const detail = screen.queryByText(missNotice);
      const recap = getRecapTexts();
      const progress = getProgressValue();

      expect(detail).not.toBeNull();
      expect(recap).toEqual(recapLabels);
      expect(progress).toBe("100");
    });
  });

  describe("ゲームのホームから開いてすべて出した場合", () => {
    beforeEach(() => {
      renderTutorial(completedProgress);
    });

    test("ゲームのホームで開いているレベルを遊ぶ操作で、そのレベルを始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 2を遊ぶ" }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });

    test("もう一度を押すと、入口を通さずに、始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "もう一度" }),
      );

      const headline = screen.queryByText(firstHeadline);
      const startButton = queryStartButton();
      const vehicle = queryVehicle("h");
      const cued = getCuedVehicles();
      const progress = getProgressValue();

      expect(headline).not.toBeNull();
      expect(startButton).toBeNull();
      expect(vehicle).not.toBeNull();
      expect(cued).toEqual(["a"]);
      expect(progress).toBe("0");
    });
  });

  describe("プレイ中に開いてすべて出した場合", () => {
    beforeEach(() => {
      render(
        <ParkingJamTutorial
          open={true}
          initialProgress={completedProgress}
          onClose={onClose}
        />,
      );
    });

    test("ミスの数え方を伝え、プレイに戻る操作で閉じること", () => {
      const detail = screen.queryByText(missNotice);
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "プレイに戻る" }),
      );

      expect(detail).not.toBeNull();
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  describe("動きを減らす設定で開いた場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      render(<ParkingJamTutorial open={true} onClose={onClose} />);
    });

    test("最初の画面で、何をするパズルかと、空の駐車場を、ゴールの一言と一緒に見せること", () => {
      const purpose = screen.queryByText(purposeText);
      const caption = screen.queryByText(goalCaption);
      const vehicle = queryVehicle("a");

      expect(purpose).not.toBeNull();
      expect(caption).not.toBeNull();
      expect(vehicle).toBeNull();
    });

    test("はじめるを押すと、動きを待たずに、車の停まった始めの盤面で最初の手順から始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "はじめる" }),
      );

      const headline = screen.queryByText(firstHeadline);
      const vehicle = queryVehicle("a");
      const cued = getCuedVehicles();

      expect(headline).not.toBeNull();
      expect(vehicle).not.toBeNull();
      expect(cued).toEqual(["a"]);
    });
  });

  describe("動きを減らす設定で操作を教える手順の場合", () => {
    beforeEach(() => {
      stubReducedMotion();
      render(
        <ParkingJamTutorial
          open={true}
          initialProgress={playingProgress}
          onClose={onClose}
        />,
      );
    });

    test("印の車を出すと、出ていく動きを待たずに次のルールの一言と印を出すこと", () => {
      moveVehicle(stepMoves[0]);
      advanceTime(0);

      const headline = screen.queryByText(roadHeadline);
      const cued = getCuedVehicles();

      expect(headline).not.toBeNull();
      expect(cued).toEqual(["b"]);
    });
  });
});
