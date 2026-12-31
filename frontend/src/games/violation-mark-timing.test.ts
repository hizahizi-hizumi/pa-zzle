import {
  exactMarkDelayClassNames,
  STATE_MARK_DELAY_MS,
  violationMarkDelayClassNames,
} from "@/games/violation-mark-timing";

describe("violationMarkDelayClassNames", () => {
  test("続けて押す盤面では、違反の印を決めた時間だけ待ってから出すこと", () => {
    const { self, group } = violationMarkDelayClassNames;

    expect(self).toContain(`data-violated:delay-[${STATE_MARK_DELAY_MS}ms]`);
    expect(group).toContain(
      `group-data-violated:delay-[${STATE_MARK_DELAY_MS}ms]`,
    );
  });
});

describe("exactMarkDelayClassNames", () => {
  test("ちょうどの数字の見え方を、決めた時間だけ待ってから替えること", () => {
    const { self, group } = exactMarkDelayClassNames;

    expect(self).toContain(`data-exact:delay-[${STATE_MARK_DELAY_MS}ms]`);
    expect(group).toContain(
      `group-data-exact:delay-[${STATE_MARK_DELAY_MS}ms]`,
    );
  });
});
