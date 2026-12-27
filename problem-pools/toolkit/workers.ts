import { fileURLToPath } from "node:url";

const workerArgument = "--worker";

export function isWorkerProcess(): boolean {
  return process.argv[2] === workerArgument;
}

type Tasks = Record<string, (job: never) => unknown>;
type Job<Task extends Tasks[string]> = Parameters<Task>[0];
type Result<Task extends Tasks[string]> = Awaited<ReturnType<Task>>;

/** 仕事を順番に1つずつ配り、`processCount` 個の束に分ける。 */
function dealJobs<T>(jobs: readonly T[], processCount: number): T[][] {
  return Array.from(
    { length: Math.min(processCount, jobs.length) },
    (_, hand) => jobs.filter((_, index) => index % processCount === hand),
  );
}

/** `dealJobs` で分けた束ごとの結果を、元の仕事の順に戻す。 */
function collectResults<T>(hands: readonly (readonly T[])[]): T[] {
  const count = hands.reduce((sum, hand) => sum + hand.length, 0);
  return Array.from(
    { length: count },
    (_, index) =>
      hands[index % hands.length]![Math.floor(index / hands.length)]!,
  );
}

/** 改行で終わる行に分ける。空の行と、改行で終わらない最後の断片は捨てる。 */
async function* splitLines(
  chunks: AsyncIterable<string>,
): AsyncGenerator<string> {
  let rest = "";
  for await (const chunk of chunks) {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop()!;
    yield* lines.filter((line) => line.length > 0);
  }
}

/**
 * 子プロセスの標準出力から、`jobs` の順に1行ずつ出る結果を受け取る。`onResult` は、結果が1つ出るたびに呼ぶ。
 * 子プロセスが失敗して終わるか、結果が足りなければ、止まった仕事を示して投げる。
 */
async function receiveResults<Result>(
  name: string,
  jobs: readonly unknown[],
  output: AsyncIterable<string>,
  exitCode: Promise<number>,
  onResult?: (result: Result) => void,
): Promise<Result[]> {
  const results: Result[] = [];
  for await (const line of splitLines(output)) {
    const result = JSON.parse(line) as Result;
    results.push(result);
    onResult?.(result);
  }
  const code = await exitCode;
  if (code !== 0 || results.length !== jobs.length) {
    const stoppedJob =
      results.length < jobs.length
        ? `。止まった仕事: ${JSON.stringify(jobs[results.length])}`
        : "";
    throw new Error(
      `子プロセスの ${name} が失敗した（終了コード ${code}、${jobs.length} 件のうち ${results.length} 件の結果を受け取った）${stoppedJob}`,
    );
  }
  return results;
}

/**
 * `queue` の先頭から1つずつ取り出し、同時に `limit` 件まで `run` する。
 * `deadline`（`performance.now()` の時刻）を過ぎたら、残りを取り出さずに終える。
 */
export async function drainQueue<T>(
  queue: T[],
  limit: number,
  run: (item: T) => Promise<void>,
  deadline = Number.POSITIVE_INFINITY,
): Promise<void> {
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (queue.length > 0 && performance.now() <= deadline) {
        await run(queue.shift()!);
      }
    }),
  );
}

/**
 * 重い処理を、同じスクリプトの子プロセスで並べて動かす。
 * スクリプトは、`isWorkerProcess()` のとき `serve` だけを呼ぶ。
 * 仕事は標準入力、結果は標準出力を通るので、どちらも JSON で表せるものにし、処理の中では標準出力に書かない。
 */
export function defineWorkers<T extends Tasks>(scriptUrl: string, tasks: T) {
  /** 1つの子プロセスで `jobs` を順に片付ける。`onResult` は、結果が1つ出るたびに呼ぶ。 */
  async function runInOneProcess<Name extends keyof T & string>(
    name: Name,
    jobs: readonly Job<T[Name]>[],
    onResult?: (result: Result<T[Name]>) => void,
  ): Promise<Result<T[Name]>[]> {
    const worker = Bun.spawn(
      [process.execPath, fileURLToPath(scriptUrl), workerArgument],
      { stdin: "pipe", stdout: "pipe", stderr: "inherit" },
    );
    worker.stdin.write(JSON.stringify({ name, jobs }));
    await worker.stdin.end();
    return receiveResults(
      name,
      jobs,
      worker.stdout.pipeThrough(new TextDecoderStream()),
      worker.exited,
      onResult,
    );
  }

  /** 1つの仕事を、1つの子プロセスで片付ける。 */
  async function run<Name extends keyof T & string>(
    name: Name,
    job: Job<T[Name]>,
  ): Promise<Result<T[Name]>> {
    const [result] = await runInOneProcess(name, [job]);
    return result!;
  }

  return {
    run,
    runInOneProcess,

    /** `processCount` 個の子プロセスに分けて片付け、結果を `jobs` の順に返す。 */
    async runInProcesses<Name extends keyof T & string>(
      name: Name,
      jobs: readonly Job<T[Name]>[],
      processCount: number,
    ): Promise<Result<T[Name]>[]> {
      return collectResults(
        await Promise.all(
          dealJobs(jobs, processCount).map((hand) =>
            runInOneProcess(name, hand),
          ),
        ),
      );
    },

    /**
     * 仕事1つごとに子プロセスを起動し、同時に `limit` 個まで動かす。結果は `jobs` の順に返す。
     * 1つの仕事が重く、かかる時間がばらつくときに使う。
     */
    async runOneByOne<Name extends keyof T & string>(
      name: Name,
      jobs: readonly Job<T[Name]>[],
      limit: number,
    ): Promise<Result<T[Name]>[]> {
      const results = new Array<Result<T[Name]>>(jobs.length);
      await drainQueue([...jobs.entries()], limit, async ([index, job]) => {
        results[index] = await run(name, job);
      });
      return results;
    },

    /** 子プロセスの側。標準入力で受け取った仕事を片付け、結果を1行ずつ書く。 */
    async serve(): Promise<void> {
      const { name, jobs } = JSON.parse(await Bun.stdin.text()) as {
        name: keyof T & string;
        jobs: unknown[];
      };
      for (const job of jobs) {
        console.log(JSON.stringify(await tasks[name]!(job as never)));
      }
    },
  };
}

export const _private = {
  collectResults,
  dealJobs,
  receiveResults,
  splitLines,
};
