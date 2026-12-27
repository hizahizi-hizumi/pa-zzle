import { _private } from "./options";

const { parseToolOptions } = _private;

const names = { values: ["jobs", "cache"], flags: ["verify"] } as const;

describe("parseToolOptions", () => {
  test("値を取る指定を読めること", () => {
    const options = parseToolOptions(["--jobs", "3"], names);

    expect(options.read("jobs")).toBe("3");
    expect(options.read("cache")).toBeUndefined();
  });

  test("値を取らない指定の有無を読めること", () => {
    const options = parseToolOptions(["--verify"], names);

    expect(options.has("verify")).toBe(true);
    expect(options.has("help")).toBe(false);
  });

  test("コマンドを取る指定なら、最初の引数をコマンドとして読むこと", () => {
    const options = parseToolOptions(["report", "--cache", "a"], {
      ...names,
      takesCommand: true,
    });

    expect(options.command).toBe("report");
    expect(options.read("cache")).toBe("a");
  });

  test.each([
    ["知らない指定", ["--verifi"]],
    ["値の無い指定", ["--jobs"]],
    ["コマンドを取らないときの、指定でない引数", ["verify"]],
  ])("%sを受け付けないこと", (_, args) => {
    const act = () => parseToolOptions(args, names);

    expect(act).toThrow();
  });
});

describe("readPositiveInteger", () => {
  test.each([
    ["指定した値", ["--jobs", "3"], 3],
    ["指定が無ければ既定の値", [], 1],
  ])("%sを返すこと", (_, args, expected) => {
    const value = parseToolOptions(args, names).readPositiveInteger("jobs", 1);

    expect(value).toBe(expected);
  });

  test.each(["0", "1.5", "three"])("正の整数でない %s を断ること", (jobs) => {
    const act = () =>
      parseToolOptions(["--jobs", jobs], names).readPositiveInteger("jobs", 1);

    expect(act).toThrow(RangeError);
  });
});
