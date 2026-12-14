import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { InputModeToggle } from "@/games/minesweeper/ui/board/InputModeToggle";
import type { MinesweeperInputMode } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import { MinesweeperGround } from "@/games/minesweeper/ui/MinesweeperGround";

type ModeToggleProps = {
  mode: MinesweeperInputMode;
  hinted: boolean;
  onChange: (mode: MinesweeperInputMode) => void;
};

// 旗モードの面と例の背景が同色になること、開くボタンの指と手がかりの指が重なることを避ける。
export function ModeToggle({ mode, hinted, onChange }: ModeToggleProps) {
  return (
    <span className="relative flex overflow-visible rounded-lg">
      <span className="relative flex overflow-hidden rounded-lg p-1">
        <span aria-hidden="true" className="absolute inset-0">
          <MinesweeperGround />
        </span>
        <span className="relative flex">
          <InputModeToggle mode={mode} onChange={onChange} />
        </span>
      </span>
      {hinted ? (
        <HowToPlayPressHint frame="outside" outline="rounded" pointer="none" />
      ) : null}
    </span>
  );
}
