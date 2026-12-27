import { useMatch } from "react-router";

import { AppShell } from "@/app/shell/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { discardSavedPlay, hasSavedPlay } from "@/games/play-state-persistence";
import { Link } from "@/router";

export function AppErrorView() {
  const { game, problemId } =
    useMatch("/puzzles/:game/play/:problemId")?.params ?? {};
  const playGameId =
    game && problemId && hasSavedPlay(game, problemId) ? game : null;

  return (
    <AppShell>
      <div className="mx-auto max-w-xl">
        <Alert>
          <AlertTitle>画面を表示できませんでした</AlertTitle>
          <AlertDescription>
            {playGameId && <p>クリアした記録は残ります。</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" onClick={() => window.location.reload()}>
                再読み込み
              </Button>
              <Button asChild variant="outline">
                <Link to="/">パズル選択へ戻る</Link>
              </Button>
              {playGameId && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    discardSavedPlay(playGameId);
                    window.location.reload();
                  }}
                >
                  途中のプレイを捨ててやり直す
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      </div>
    </AppShell>
  );
}
