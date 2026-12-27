import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  appendJsonLines,
  readJsonLinesInProgress,
  resumeJsonLines,
  takeContiguous,
} from "./jsonl";

const interrupted = '{"index":0}\n{"ind';
let directory: string;
let file: string;
let missingFile: string;

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), "problem-pools-jsonl-"));
  file = path.join(directory, "candidates.jsonl");
  missingFile = path.join(directory, "missing.jsonl");
  writeFileSync(file, interrupted);
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("resumeJsonLines", () => {
  test("ファイルが無ければ空を返すこと", () => {
    const records = resumeJsonLines(missingFile);

    expect(records).toEqual([]);
  });

  test("書きかけの最後の行を捨て、続きを次の行から書き足せること", () => {
    const records = resumeJsonLines(file);
    appendJsonLines(file, [{ index: 1 }]);

    expect(records).toEqual([{ index: 0 }]);
    expect(readFileSync(file, "utf8")).toBe('{"index":0}\n{"index":1}\n');
  });
});

describe("readJsonLinesInProgress", () => {
  test("ファイルが無ければ空を返すこと", () => {
    const records = readJsonLinesInProgress(missingFile);

    expect(records).toEqual([]);
  });

  test("書きかけの最後の行を読まず、ファイルを変えないこと", () => {
    const records = readJsonLinesInProgress(file);

    expect(records).toEqual([{ index: 0 }]);
    expect(readFileSync(file, "utf8")).toBe(interrupted);
  });
});

describe("takeContiguous", () => {
  test("番号の順に、途切れる手前までを返すこと", () => {
    const contiguous = takeContiguous([2, 0, 1, 4], (index) => index);

    expect(contiguous).toEqual([0, 1, 2]);
  });

  test("同じ番号の記録は、後のものを使うこと", () => {
    const contiguous = takeContiguous(
      [
        { index: 0, version: 1 },
        { index: 0, version: 2 },
      ],
      ({ index }) => index,
    );

    expect(contiguous).toEqual([{ index: 0, version: 2 }]);
  });
});
