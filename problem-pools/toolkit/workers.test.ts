import { _private, drainQueue } from "./workers";

const { collectResults, dealJobs, receiveResults, splitLines } = _private;

async function* toChunks(texts: readonly string[]) {
  yield* texts;
}

describe("dealJobs", () => {
  const jobs = [0, 1, 2, 3, 4, 5, 6];

  test("仕事を順番に1つずつ配ること", () => {
    const hands = dealJobs(jobs, 3);

    expect(hands).toEqual([
      [0, 3, 6],
      [1, 4],
      [2, 5],
    ]);
  });

  test("仕事より多いプロセスには分けないこと", () => {
    const hands = dealJobs(jobs, 10);

    expect(hands).toHaveLength(jobs.length);
  });
});

describe("collectResults", () => {
  test.each([
    [
      "端数の出る束",
      [
        [0, 3, 6],
        [1, 4],
        [2, 5],
      ],
      [0, 1, 2, 3, 4, 5, 6],
    ],
    [
      "同じ長さの束",
      [
        [0, 2],
        [1, 3],
      ],
      [0, 1, 2, 3],
    ],
    ["仕事の無い束", [], []],
  ])("%sの結果を、元の仕事の順に戻すこと", (_, hands, expected) => {
    const results = collectResults<number>(hands);

    expect(results).toEqual(expected);
  });
});

describe("splitLines", () => {
  const texts = ['{"a":', '1}\n\n{"a":2}\n{"a"', ":3"];

  test("行の途中で切れた断片をつなぎ、空の行と改行で終わらない断片を捨てること", async () => {
    const lines = await Array.fromAsync(splitLines(toChunks(texts)));

    expect(lines).toEqual(['{"a":1}', '{"a":2}']);
  });
});

describe("receiveResults", () => {
  const jobs = [{ seed: "a" }, { seed: "b" }];

  test("全件そろって正常に終われば、仕事の順に返すこと", async () => {
    const results = await receiveResults(
      "solve",
      jobs,
      toChunks(["1\n2\n"]),
      Promise.resolve(0),
    );

    expect(results).toEqual([1, 2]);
  });

  test.each([
    ["終了コードが 0 でなければ", ["1\n2\n"], 1, "終了コード 1"],
    ["結果の件数が足りなければ", ["1\n"], 0, '止まった仕事: {"seed":"b"}'],
    ["結果を書く途中で止まれば", ["1\n{"], 137, '止まった仕事: {"seed":"b"}'],
  ])("%s、投げること", async (_, texts, exitCode, message) => {
    const act = () =>
      receiveResults("solve", jobs, toChunks(texts), Promise.resolve(exitCode));

    await expect(act).rejects.toThrow(message);
  });
});

describe("drainQueue", () => {
  let queue: number[];
  let running: number;
  let mostRunning: number;
  let done: number[];

  async function run(item: number): Promise<void> {
    running += 1;
    mostRunning = Math.max(mostRunning, running);
    await Promise.resolve();
    running -= 1;
    done.push(item);
  }

  beforeEach(() => {
    queue = [1, 2, 3, 4, 5];
    running = 0;
    mostRunning = 0;
    done = [];
  });

  test("同時に動かす数を上限までにして、すべて取り出すこと", async () => {
    await drainQueue(queue, 2, run);

    expect(mostRunning).toBe(2);
    expect(done.toSorted()).toEqual([1, 2, 3, 4, 5]);
  });

  test("期限を過ぎたら、残りを取り出さないこと", async () => {
    await drainQueue(queue, 1, run, performance.now() - 1);

    expect(queue).toEqual([1, 2, 3, 4, 5]);
  });
});
