import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { LoopPuzzleHowToPlayDialog } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(cleanup);

function openTab(name: string): HTMLElement {
  fireEvent.mouseDown(screen.getByRole("tab", { name }), {
    button: 0,
    ctrlKey: false,
  });
  return screen.getByRole("tabpanel", { name });
}

function listHeadings(panel: HTMLElement, level: number): (string | null)[] {
  return within(panel)
    .getAllByRole("heading", { level })
    .map((heading) => heading.textContent);
}

describe("LoopPuzzleHowToPlayDialog", () => {
  const onOpenTutorial = vi.fn();

  beforeEach(() => {
    render(
      <LoopPuzzleHowToPlayDialog
        open
        onClose={vi.fn()}
        onOpenTutorial={onOpenTutorial}
      />,
    );
  });

  test("ルールのタブで、数字・線の形・輪の数を分けて言うこと", () => {
    const panel = screen.getByRole("tabpanel", { name: "ルール" });

    const rules = listHeadings(panel, 3);

    expect(rules).toEqual([
      "数字のまわりに数字と同じ数の線を引きます。",
      "枝分かれや行き止まりが無いように線をつなげます。",
      "全部の線で1つの輪を作ります。",
    ]);
  });

  test("操作のタブで、引き方・やり直し・知らせ・キーボードの順に見せること", () => {
    const panel = openTab("操作");

    const sections = listHeadings(panel, 3);

    expect(sections).toEqual([
      "引き方",
      "やり直し",
      "盤面の下の知らせ",
      "キーボード",
    ]);
  });

  test("輪が分かれた知らせに、本番と同じ文を見せること", async () => {
    const panel = openTab("操作");

    const notice = await within(panel).findByText(
      "線が1つの輪になっていません",
      { selector: "[role=status]" },
    );

    expect(notice.closest("[inert]")).not.toBeNull();
  });

  test("採点のタブで、速さが100点であることと、0点になる倍率を言うこと", () => {
    const panel = openTab("採点");

    const heading = within(panel).getByRole("heading", { level: 3 });

    expect(heading.textContent).toContain("速さ");
    expect(heading.textContent).toContain("100点");
    expect(panel.textContent).toContain("短くても基準時間の3倍です。");
  });
});
