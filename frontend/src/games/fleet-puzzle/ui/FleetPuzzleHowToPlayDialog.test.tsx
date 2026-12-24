import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import {
  FLEET_PUZZLE_RETRACTED_SHIP_PENALTY,
  FLEET_PUZZLE_SCORE_MAXIMUMS,
} from "@/games/fleet-puzzle/score";
import { FleetPuzzleHowToPlayDialog } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog";

afterEach(cleanup);

describe("FleetPuzzleHowToPlayDialog", () => {
  beforeEach(() => {
    render(<FleetPuzzleHowToPlayDialog open onClose={vi.fn()} />);
  });

  function getDialog(): HTMLElement {
    return screen.getByRole("dialog", { name: "戦艦パズルの遊び方" });
  }

  function openTab(name: string): HTMLElement {
    fireEvent.mouseDown(within(getDialog()).getByRole("tab", { name }), {
      button: 0,
      ctrlKey: false,
    });
    return within(getDialog()).getByRole("tabpanel", { name });
  }

  function listHeadings(panel: HTMLElement, level: number) {
    return within(panel)
      .getAllByRole("heading", { level })
      .map((heading) => heading.textContent);
  }

  test("ゴールの盤面を、1つだけ描くこと", () => {
    const goals = within(getDialog()).getAllByRole("img", {
      name: "ゴールの盤面",
    });

    expect(goals).toHaveLength(1);
  });

  test("ルールのタブで、数字・一覧・まっすぐ・離れ方・見えている形・形の決まり方の順に言うこと", () => {
    const panel = within(getDialog()).getByRole("tabpanel", { name: "ルール" });

    const rules = listHeadings(panel, 3);

    expect(rules).toEqual([
      "左と上の数字にはその行や列にある船のマスの数が書かれています。",
      "盤面の下の一覧にある船を全部見つけます。",
      "船のマスは縦か横にまっすぐ並んでいます。",
      "船どうしは縦にも横にも斜めにも離れています。",
      "最初から見えている船の形でどちらへ続くかが分かります。四角は船の途中で縦か横の両側へ続きます。",
      "置いた船は両端の先にもう船が続かなくなると船の形に変わります。",
    ]);
  });

  test("ルールの例に、できる形とできない形の判定を添えること", () => {
    const panel = within(getDialog()).getByRole("tabpanel", { name: "ルール" });

    const counts = [
      "数字どおり",
      "数字より多い",
      "一覧どおり",
      "一覧より多い",
      "まっすぐ",
      "曲がっている",
      "離れている",
      "くっついている",
    ].map((name) => within(panel).queryAllByRole("figure", { name }).length);

    expect(counts).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
  });

  test("操作のタブで、押す・なぞる・数字を押す操作とやり直しを言うこと", () => {
    const panel = openTab("操作");

    expect(listHeadings(panel, 3)).toEqual([
      "見つけ方",
      "やり直し",
      "キーボード",
    ]);
    expect(listHeadings(panel, 4)).toEqual([
      "盤面の下で「船」か「海」を選んでマスを押すと選んだ物を置けます。",
      "置いた船は「船」を選んで押すと空白に戻り「海」を選んで押すと海に替わります。",
      "マスをなぞると通った空白に選んだ物を並べて置けます。",
      "置いた船が並んだ所を「船」を選んでなぞると空白に戻ります。付けた海は「海」を選んでなぞります。",
      "右クリックすると「船」を選んでいても海を置けます。",
      "船のマスの数が合った数字を押すとその行や列の残りの空白が海になります。",
    ]);
  });

  test("採点のタブで、満点と減点を score.ts の値から示し、数え方の流れごとの回数を添えること", () => {
    const panel = openTab("採点");

    const text = panel.textContent ?? "";

    expect(text).toContain(`${FLEET_PUZZLE_SCORE_MAXIMUMS.accuracy}点`);
    expect(text).toContain(`${FLEET_PUZZLE_SCORE_MAXIMUMS.speed}点`);
    expect(text).toContain(`1回 −${FLEET_PUZZLE_RETRACTED_SHIP_PENALTY}点`);
    expect(
      within(panel)
        .getAllByRole("figure")
        .map((figure) => figure.querySelector("figcaption")?.textContent),
    ).toEqual([
      "同じマスを続けて押す → 置き直し 0回",
      "ほかのマスを押してから戻って押す → 置き直し 1回",
      "ほかのマスを押した後でも続けて押して船に戻す → 置き直し 0回",
      "数字を押してから「待った」で消す → 置き直し 1回",
      "置いてすぐ「待った」 → 置き直し 0回",
      "置いてすぐ「盤面を戻す」 → 置き直し 1回",
    ]);
  });
});
