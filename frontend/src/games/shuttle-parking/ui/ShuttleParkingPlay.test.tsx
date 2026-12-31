import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ComponentProps } from "react";

import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_BOARD_DELAY_MS,
} from "@/games/shuttle-parking/play/exit-timeline";
import { createShuttleParkingInitialState } from "@/games/shuttle-parking/puzzle/rules";
import { ShuttleParkingPlay } from "@/games/shuttle-parking/ui/ShuttleParkingPlay";
import { STUCK_NOTICE_LABEL } from "@/games/shuttle-parking/ui/ShuttleParkingStuckNotice";

afterEach(cleanup);

function createProps(): ComponentProps<typeof ShuttleParkingPlay> {
  return {
    difficulty: "3",
    progress: "playing",
    problem: {
      lot: {
        size: 4,
        openSides: ["top"],
        cars: [
          {
            row: 0,
            column: 0,
            orientation: "vertical",
            capacity: 2,
            color: "a",
          },
          {
            row: 2,
            column: 0,
            orientation: "vertical",
            capacity: 2,
            color: "b",
          },
          {
            row: 0,
            column: 2,
            orientation: "vertical",
            capacity: 2,
            color: "b",
          },
        ],
      },
      passengers: ["b", "a", "b", "a", "b", "b"],
      bayCount: 2,
    },
    state: {
      parkedCarIds: [1, 2],
      waitingCars: [{ carId: 0, seatedCount: 0 }],
      boardedCount: 0,
    },
    operation: null,
    isStuck: false,
    elapsedMs: 65_000,
    undoCount: 1,
    canUndo: true,
    canRestart: true,
    result: null,
    recordFeedback: { kind: "none" } as const,
    onExitCar: vi.fn(),
    onUndo: vi.fn(),
    onRestart: vi.fn(),
    onReplay: vi.fn(),
    onStartNewProblem: vi.fn(),
    onOpenGameHome: vi.fn(),
    onOpenHowToPlay: vi.fn(),
    onBackToAppHome: vi.fn(),
    onClearAnimationComplete: vi.fn(),
    renderSettingsDialog: () => null,
    onOpenDiagnostics: vi.fn(),
  };
}

describe("ShuttleParkingPlay", () => {
  let props: ComponentProps<typeof ShuttleParkingPlay>;

  beforeEach(() => {
    props = createProps();
    render(<ShuttleParkingPlay {...props} />);
  });

  test("プレイ中に難易度を表示しないこと", () => {
    expect(screen.queryByText("レベル 3")).toBeNull();
  });

  test("「待った」を使った回数を見出しに示すこと", () => {
    const undoCount = screen.getByText("待った").parentElement;

    expect(undoCount?.textContent).toMatch(/待った\s*1/);
  });

  test("駐車場に残る車だけを押せるように出すこと", () => {
    const lot = within(
      screen.getByRole("group", { name: "送迎パーキングの駐車場" }),
    );

    const cars = lot.getAllByRole("button");

    expect(cars.map((car) => car.getAttribute("aria-label"))).toEqual([
      "青の2人乗りの車 上向き",
      "青の2人乗りの車 上向き",
    ]);
  });

  test("車を押すとその車を出す操作を通知すること", () => {
    const car = within(
      screen.getByRole("group", { name: "送迎パーキングの駐車場" }),
    )
      .getAllByRole("button")
      .find((button) => button.dataset.carId === "2");

    fireEvent.click(car!);

    expect(props.onExitCar).toHaveBeenCalledWith(2);
  });

  test("駐車場の車を、左上から行ごとの順に並べること", () => {
    const cars = within(
      screen.getByRole("group", { name: "送迎パーキングの駐車場" }),
    ).getAllByRole("button");
    const { cars: lotCars } = props.problem.lot;

    const positions = cars.map((button) => {
      const { row, column } = lotCars[Number(button.dataset.carId)]!;
      return row * props.problem.lot.size + column;
    });

    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  test("待機枠の数と待っている車の座席を示すこと", () => {
    const bays = screen.getByRole("list", { name: "待機枠 2か所中1台" });

    const waiting = within(bays).getByRole("img");

    expect(waiting.getAttribute("aria-label")).toBe("赤の車 2席中0人");
  });

  test("乗客の列を先頭から読み上げること", () => {
    const queue = screen.getByRole("img", { name: /^乗客の列/ });

    expect(queue.getAttribute("aria-label")).toBe(
      "乗客の列 残り6人 先頭から 青 赤 青 赤 青 青",
    );
  });

  test("出した車の数を手数として示すこと", () => {
    const moves = screen.getByText("手数").parentElement;

    expect(moves?.textContent).toBe("手数1");
  });

  test("待ったを押すと通知すること", () => {
    fireEvent.click(screen.getByRole("button", { name: "待った" }));

    expect(props.onUndo).toHaveBeenCalledOnce();
  });
});

describe("手詰まりの場合", () => {
  test("手詰まりを知らせ、待ったを押せるままにすること", () => {
    const props = { ...createProps(), isStuck: true };
    render(<ShuttleParkingPlay {...props} />);

    fireEvent.click(screen.getByRole("button", { name: "待った" }));

    expect(screen.getByText(STUCK_NOTICE_LABEL)).toBeTruthy();
    expect(props.onUndo).toHaveBeenCalledOnce();
  });
});

describe("すぐ手詰まりになる車を押した場合", () => {
  const blocked = {
    id: 5,
    type: "blocked",
    carId: 1,
    reason: "dead-end",
  } as const;

  function getNoticeText(): string | undefined {
    return document.querySelector("[data-dead-end-notice]")?.textContent;
  }

  test("次の空き枠と読み上げで、出せないわけを知らせること", () => {
    const { rerender } = render(<ShuttleParkingPlay {...createProps()} />);

    rerender(<ShuttleParkingPlay {...createProps()} operation={blocked} />);

    expect(getNoticeText()).toBe("入れると\n手詰まり");
    expect(screen.getByRole("status").textContent).toContain("すぐ手詰まり");
  });

  test("開き直したときは、前の知らせをもう一度出さないこと", () => {
    render(<ShuttleParkingPlay {...createProps()} operation={blocked} />);

    expect(getNoticeText()).toBeUndefined();
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

describe("前を塞がれた車を押した場合", () => {
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }) as unknown as Animation);
  const state = {
    parkedCarIds: [0, 1, 2],
    waitingCars: [],
    boardedCount: 0,
  };
  let rerender: ReturnType<typeof render>["rerender"];

  function pressBlocked(id: number): void {
    rerender(
      <ShuttleParkingPlay
        {...createProps()}
        state={state}
        operation={{
          id,
          type: "blocked",
          carId: 1,
          reason: "path-blocked",
          blockerIds: [0],
        }}
      />,
    );
  }

  beforeEach(() => {
    cancel.mockClear();
    animate.mockClear();
    HTMLElement.prototype.animate = animate;
    ({ rerender } = render(
      <ShuttleParkingPlay {...createProps()} state={state} />,
    ));
    pressBlocked(1);
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  test("押した車を動かし、塞いでいる車に印を付け、わけを読み上げること", () => {
    const movedCarIds = (animate.mock.contexts as HTMLElement[]).map(
      (element) => element.dataset.carId,
    );

    expect(movedCarIds).toEqual(["1", "0"]);
    expect(screen.getByRole("status").textContent).toContain("前に車がある");
  });

  test("描き直しても、動きを繰り返さないこと", () => {
    pressBlocked(1);

    expect(animate).toHaveBeenCalledTimes(2);
  });

  test("続けて押すと、前の印を消してから動かし直すこと", () => {
    pressBlocked(2);

    expect(cancel).toHaveBeenCalledOnce();
    expect(animate).toHaveBeenCalledTimes(4);
  });
});

describe("車を出した場合", () => {
  function listWaitingCars(startedAt: number): string[] {
    const { problem } = createProps();
    render(
      <ShuttleParkingPlay
        {...createProps()}
        operation={{
          id: 1,
          type: "exited",
          carId: 0,
          timeline: createShuttleParkingExitTimeline(
            createShuttleParkingInitialState(problem),
            0,
            [
              { type: "boarded", passengerIndex: 0, carId: 0 },
              { type: "departed", carId: 0 },
            ],
          ),
          startedAt,
        }}
      />,
    );
    return within(screen.getByRole("list", { name: /^待機枠/ }))
      .queryAllByRole("img")
      .map((car) => car.getAttribute("aria-label") ?? "");
  }

  test("出した直後は、誰も乗っていない車を待機枠に見せること", () => {
    const cars = listWaitingCars(Date.now());

    expect(cars).toEqual([expect.stringMatching(/席中0人$/)]);
  });

  test("人が乗った後に開き直したら、たった時間の続きの姿を見せること", () => {
    const cars = listWaitingCars(
      Date.now() - SHUTTLE_PARKING_BOARD_DELAY_MS - 50,
    );

    expect(cars).toEqual([expect.stringMatching(/席中1人$/)]);
  });

  test("出発まで見せ終えた後に開き直したら、盤面の今の状態を見せること", () => {
    const cars = listWaitingCars(Date.now() - 60_000);

    expect(cars).toHaveLength(createProps().state.waitingCars.length);
  });
});

describe("クリア演出の場合", () => {
  test("演出を終えたら完了を通知すること", async () => {
    const props = { ...createProps(), progress: "clearing" as const };

    render(<ShuttleParkingPlay {...props} />);

    await vi.waitFor(() => {
      expect(props.onClearAnimationComplete).toHaveBeenCalledOnce();
    });
  });
});
