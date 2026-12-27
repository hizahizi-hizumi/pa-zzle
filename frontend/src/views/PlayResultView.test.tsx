import { createProblemId } from "@pa-zzle/shared/problem-id";
import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  createMemoryRouter,
  type InitialEntry,
  RouterProvider,
} from "react-router";
import { createRecordResultLocationState } from "@/app/navigation/record-result-location-state";
import {
  randomProblemSettings,
  _private as randomSettingsPrivate,
} from "@/features/random-play/random-problem-settings";
import { randomProblemUnavailable } from "@/features/random-play/random-problem-unavailable";
import { appendPlayRecord, readPlayRecords } from "@/features/records/storage";
import { createNanpurePlayRecord } from "@/games/nanpure/play-record";
import { createNanpureProblemIdentity } from "@/games/nanpure/problem/problem";
import { selectNanpureProblemForDifficulty } from "@/games/nanpure/problem-selection";
import { PlayResultView } from "@/views/PlayResultView";

vi.mock("@/lib/internal-diagnostics", () => ({
  internalDiagnosticsAvailable: false,
  buildRevision: null,
}));

const arrival = vi.hoisted(() => ({ isArriving: false }));
vi.mock(
  "@/features/records/hooks/use-arriving-play-records",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("@/features/records/hooks/use-arriving-play-records")
      >();
    return {
      useArrivingPlayRecords: () => ({
        ...original.useArrivingPlayRecords(),
        isArriving: arrival.isArriving,
      }),
    };
  },
);

afterEach(() => {
  cleanup();
  arrival.isArriving = false;
  window.localStorage.clear();
  randomSettingsPrivate.reset();
  randomProblemUnavailable.dismiss();
  window.history.replaceState({}, "", "/");
});

const performance = {
  elapsedMs: 120_000,
  mistakeCount: 1,
  undoCount: 2,
  restartCount: 0,
};
const nanpureProblem = selectNanpureProblemForDifficulty("3", "result-view");
const nanpureProblemId = createProblemId(nanpureProblem.identity);
const nanpureRecord = createNanpurePlayRecord({
  difficulty: "3",
  problemIdentity: nanpureProblem.identity,
  startedAt: 1_000,
  completedAt: 121_000,
  result: performance,
});

type ResultRouter = ReturnType<typeof createMemoryRouter>;

function renderAt(entry: InitialEntry): ResultRouter {
  const router = createMemoryRouter(
    [
      {
        path: "/puzzles/:game/result/:recordId",
        element: <PlayResultView />,
      },
      { path: "/puzzles/nanpure/play/:problemId", element: <p>プレイ画面</p> },
      { path: "/puzzles/nanpure", element: <p>ゲームのホーム</p> },
      { path: "/records", element: <p>記録画面</p> },
      { path: "/settings/random", element: null },
    ],
    { initialEntries: [entry] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function createResultPath(record: PlayRecord): string {
  return `/puzzles/${record.gameId}/result/${encodeURIComponent(record.id)}`;
}

describe("今の版の記録の場合", () => {
  let router: ResultRouter;

  beforeEach(() => {
    appendPlayRecord(nanpureRecord);
    router = renderAt(createResultPath(nanpureRecord));
  });

  test("記録の難易度と成績で結果画面を出すこと", () => {
    const resultScreen = screen.getByRole("region", { name: "プレイ結果" });

    expect(resultScreen.textContent).toContain("レベル 3");
    expect(resultScreen.textContent).toContain("02:00");
  });

  test("保存結果の state が無いと自己ベスト更新を告知しないこと", () => {
    const bestUpdate = screen.queryByLabelText(/自己ベスト更新/);

    expect(bestUpdate).toBeNull();
  });

  test("次の問題で記録と同じ難易度のプレイ画面へ記録の問題を避けて移ること", () => {
    fireEvent.click(screen.getByRole("button", { name: "次の問題" }));

    const { location } = router.state;

    const nextProblemId = location.pathname.replace(
      "/puzzles/nanpure/play/",
      "",
    );

    expect(nextProblemId).toBeTruthy();
    expect(nextProblemId).not.toBe(nanpureProblemId);
    expect(location.search).toBe("");
  });

  describe("出題条件に合う問題が無い場合", () => {
    beforeEach(() => {
      randomProblemSettings.setGame("nanpure", ["perfect"]);
      fireEvent.click(screen.getByRole("button", { name: "次の問題" }));
    });

    test("知らせから出題対象を変えると、そのゲームのランダム出題の画面を開くこと", () => {
      act(() => randomProblemUnavailable.getSnapshot()?.openTargetsScreen?.());

      const { pathname, search } = router.state.location;

      expect(pathname + search).toBe("/settings/random?game=nanpure");
    });
  });

  test("もう一度で記録の問題 ID を付けたプレイ画面へ移ること", () => {
    fireEvent.click(screen.getByRole("button", { name: "もう一度" }));

    const { location } = router.state;

    expect(location.pathname).toBe(`/puzzles/nanpure/play/${nanpureProblemId}`);
    expect(location.search).toBe("");
  });

  test("ゲームのホームへで、記録の問題を選んだゲームのホームへ移ること", () => {
    fireEvent.click(screen.getByRole("button", { name: "問題選択" }));

    const { location } = router.state;

    expect(location.pathname).toBe("/puzzles/nanpure");
    expect(location.search).toBe(`?problem=${nanpureProblemId}`);
  });
});

describe("自己ベストを更新したプレイの結果の場合", () => {
  const resultState = createRecordResultLocationState({
    status: "updated",
    updates: [{ metricId: "play-score", previousValue: 80, currentValue: 90 }],
  });

  beforeEach(() => {
    appendPlayRecord(nanpureRecord);
  });

  describe("クリアから進んだ場合", () => {
    beforeEach(async () => {
      const router = renderAt(`/puzzles/nanpure/play/${nanpureProblemId}`);
      await act(() =>
        router.navigate(createResultPath(nanpureRecord), {
          replace: true,
          state: resultState,
        }),
      );
    });

    test("自己ベスト更新を告知すること", () => {
      const bestUpdate = screen.getByLabelText(/スコアの自己ベスト更新/);

      expect(bestUpdate.getAttribute("aria-label")).toContain("+10点");
    });
  });

  describe("再読み込みか、ブラウザの戻る・進むで開いた場合", () => {
    beforeEach(() => {
      renderAt({
        pathname: createResultPath(nanpureRecord),
        state: resultState,
      });
    });

    test("自己ベスト更新を告知し直さないこと", () => {
      const bestUpdate = screen.queryByLabelText(/自己ベスト更新/);

      expect(bestUpdate).toBeNull();
    });
  });
});

describe("端末に無い記録が届くかもしれない場合", () => {
  beforeEach(() => {
    arrival.isArriving = true;
    renderAt(createResultPath(nanpureRecord));
  });

  test("見つからないと言わずに、読み込んでいることを示すこと", () => {
    const status = screen.getByRole("status");

    expect(status.textContent).toBe("記録を読み込んでいます");
    expect(screen.queryByText("記録が見つかりません")).toBeNull();
  });
});

describe("保存済みの過去の自己ベストがある場合", () => {
  const olderRecord = createNanpurePlayRecord({
    difficulty: "3",
    problemIdentity: nanpureProblem.identity,
    startedAt: 100,
    completedAt: 60_100,
    result: {
      elapsedMs: 60_000,
      mistakeCount: 0,
      undoCount: 0,
      restartCount: 0,
    },
  });
  const laterRecord = createNanpurePlayRecord({
    difficulty: "3",
    problemIdentity: nanpureProblem.identity,
    startedAt: 200_000,
    completedAt: 230_000,
    result: {
      elapsedMs: 30_000,
      mistakeCount: 0,
      undoCount: 0,
      restartCount: 0,
    },
  });

  beforeEach(() => {
    for (const record of [olderRecord, nanpureRecord, laterRecord]) {
      appendPlayRecord(record);
    }
    renderAt(createResultPath(nanpureRecord));
  });

  test("記録を開き直してもそのプレイより前の自己ベストを表示すること", () => {
    const time = screen.getByLabelText(/基準時間との差の自己ベストとの差/);
    const score = screen.getByLabelText(/スコアの自己ベストとの差/);
    const mistakes = screen.getByLabelText(/ミスの自己ベストとの差/);

    expect(time.textContent).toContain("+01:00");
    expect(score.textContent).toMatch(/^-\d+点$/);
    expect(mistakes.textContent).toBe("+1回");
    expect(screen.queryByLabelText(/自己ベスト更新/)).toBeNull();
  });
});

describe("問題集に無い問題の記録の場合", () => {
  const unreplayableRecord = createNanpurePlayRecord({
    difficulty: "3",
    problemIdentity: createNanpureProblemIdentity("x-wing", 999_999),
    startedAt: 2_000,
    completedAt: 122_000,
    result: performance,
  });

  beforeEach(() => {
    appendPlayRecord(unreplayableRecord);
    renderAt(createResultPath(unreplayableRecord));
  });

  test("もう一度を押せない状態で出すこと", () => {
    const replayButton = screen.getByRole("button", { name: "もう一度" });

    expect(replayButton.hasAttribute("disabled")).toBe(true);
  });
});

const unrenderableRecord: PlayRecord = {
  ...nanpureRecord,
  id: "unknown-version",
  payloadVersion: 99,
};
const unrenderableCases = [
  ["存在しない記録 ID", "/puzzles/nanpure/result/missing"],
  ["結果を作れない版の記録", createResultPath(unrenderableRecord)],
] as const;

describe.each(unrenderableCases)("%sの場合", (_, path) => {
  beforeEach(() => {
    appendPlayRecord(unrenderableRecord);
    renderAt(path);
  });

  test("記録が見つからないことを示し記録画面への導線を出すこと", () => {
    const heading = screen.getByRole("heading", {
      name: "記録が見つかりません",
    });
    const backLink = screen.getByRole("link", { name: "記録へ戻る" });

    expect(heading).toBeTruthy();
    expect(backLink.getAttribute("href")).toBe("/records");
  });
});

describe("保存に失敗した記録の結果を開き直した場合", () => {
  const saveFailureMessage = /記録を保存できませんでした/;

  function reopen() {
    renderAt({
      pathname: createResultPath(nanpureRecord),
      state: createRecordResultLocationState(
        { status: "failed" },
        nanpureRecord,
      ),
    });
  }

  describe("空きが無いままの場合", () => {
    beforeEach(() => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
      reopen();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("記録が無くても結果を表示して保存失敗を伝えること", () => {
      const resultScreen = screen.getByRole("region", { name: "プレイ結果" });
      const message = screen.getByText(saveFailureMessage);

      expect(resultScreen.textContent).toContain("レベル 3");
      expect(resultScreen.textContent).toContain("02:00");
      expect(message).toBeTruthy();
    });
  });

  describe("空きができている場合", () => {
    beforeEach(() => {
      reopen();
    });

    test("記録を保存し直し、保存失敗を伝えないこと", () => {
      const records = readPlayRecords();
      const resultScreen = screen.getByRole("region", { name: "プレイ結果" });
      const message = screen.queryByText(saveFailureMessage);

      expect(records.map(({ id }) => id)).toEqual([nanpureRecord.id]);
      expect(resultScreen.textContent).toContain("レベル 3");
      expect(message).toBeNull();
    });
  });
});

describe("ほかの結果IDの未保存記録を履歴に持つ場合", () => {
  beforeEach(() => {
    renderAt({
      pathname: "/puzzles/nanpure/result/another-id",
      state: createRecordResultLocationState(
        { status: "failed" },
        nanpureRecord,
      ),
    });
  });

  test("履歴中の記録を異なるURLの結果として誤表示しないこと", () => {
    const message = screen.getByRole("heading", {
      name: "記録が見つかりません",
    });

    expect(message).toBeTruthy();
  });
});
