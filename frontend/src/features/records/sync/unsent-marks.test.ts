import {
  listUnsentKeys,
  listUnsentMarks,
  markUnsent,
  settleUnsentMarks,
  type UnsentMark,
} from "@/features/records/sync/unsent-marks";
import { createTwoTabStorages } from "@/testing/browser-storage";

describe("settleUnsentMarks", () => {
  const key = "1000:test-game";
  let shared: ReturnType<typeof createTwoTabStorages>;
  let sentMarks: UnsentMark[];

  beforeEach(() => {
    shared = createTwoTabStorages();
    markUnsent("attempt", key, shared.tabs[0]);
    shared.deliver();
    sentMarks = listUnsentMarks("attempt", shared.tabs[0]);
  });

  test("送り終えた印を消すこと", () => {
    settleUnsentMarks(sentMarks, "sent", shared.tabs[0]);
    const marks = listUnsentMarks("attempt", shared.tabs[0]);

    expect(marks).toEqual([]);
  });

  test("断られた分は、印を残したまま送る対象から外すこと", () => {
    settleUnsentMarks(sentMarks, "rejected", shared.tabs[0]);
    const marks = listUnsentMarks("attempt", shared.tabs[0]);
    const unsentKeys = listUnsentKeys("attempt", shared.tabs[0]);

    expect(marks.map((mark) => mark.key)).toEqual([key]);
    expect(unsentKeys).toEqual([]);
  });

  describe("送っている間に、ほかのタブで変わった場合", () => {
    beforeEach(() => {
      markUnsent("attempt", key, shared.tabs[1]);
    });

    test.each(["sent", "rejected"] as const)(
      "%s でも、変わった分はまだ送っていないものとして残すこと",
      (result) => {
        settleUnsentMarks(sentMarks, result, shared.tabs[0]);
        shared.deliver();
        const unsentKeys = shared.tabs.map((tab) =>
          listUnsentKeys("attempt", tab),
        );

        expect(unsentKeys).toEqual([[key], [key]]);
      },
    );
  });
});
