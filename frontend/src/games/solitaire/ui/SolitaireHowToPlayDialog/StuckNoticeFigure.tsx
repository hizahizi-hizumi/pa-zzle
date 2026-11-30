import { UndoButton } from "@/components/UndoButton";
import { SolitaireStuckNotice } from "@/games/solitaire/ui/SolitaireStuckNotice";
import { SolitaireUndoBar } from "@/games/solitaire/ui/SolitaireUndoBar";
import { solitaireToneClassNames } from "@/games/solitaire/ui/solitaire-tone";
import { cn } from "@/lib/utils";

function ignoreFigurePress() {}

/**
 * プレイ画面の下の帯と同じ並びで、待ったの丸の左に状態の知らせを出した、押しても何も起きない静止の図。
 * 知らせの言葉は卓の地の上に出るので、プレイ画面と同じ卓の地の上に置く。
 */
export function StuckNoticeFigure() {
  return (
    // 押せない1枚の絵として、読み上げでは名前だけを伝える。
    <div role="img" aria-label="盤面の下に出る知らせ">
      <div
        aria-hidden="true"
        inert
        className={cn("rounded-md px-2 py-1", solitaireToneClassNames.ground)}
      >
        <SolitaireUndoBar notice={<SolitaireStuckNotice />}>
          <UndoButton disabled={false} onUndo={ignoreFigurePress} />
        </SolitaireUndoBar>
      </div>
    </div>
  );
}
