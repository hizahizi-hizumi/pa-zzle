import { Dialog as DialogPrimitive } from "radix-ui";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useRef,
} from "react";
import { Link } from "react-router";

import type { GameHomePath } from "@/app/game-integration/game-catalog-entry";
import { SettingsLink } from "@/app/navigation/SettingsLink";
import { playGameSelectSound } from "@/components/app-decision-sound";
import { BrandMark } from "@/components/BrandMark";
import type { GamePictogramSource } from "@/components/GamePictogram";
import { GamePictogramPlate } from "@/components/GamePictogramPlate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import type { AppLaunchTitle } from "@/lib/app-launch";
import "@/views/PuzzleSelectionView/AppTitleScreen.css";

type AppTitleScreenGame = {
  name: string;
  pictogram: GamePictogramSource;
  to: GameHomePath;
  isUnreleased: boolean;
};

type AppTitleScreenProps = {
  title: AppLaunchTitle;
  games: readonly AppTitleScreenGame[];
  onEnter: () => void;
};

function stopPropagation(event: MouseEvent) {
  event.stopPropagation();
}

export function AppTitleScreen({ title, games, onEnter }: AppTitleScreenProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const ready = title.status === "ready";

  function enter(event: MouseEvent) {
    event.stopPropagation();
    if (ready) {
      onEnter();
    }
  }

  function enterByKey(event: KeyboardEvent) {
    if (
      event.target === event.currentTarget &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      if (ready) {
        onEnter();
      }
    }
  }

  function enterGame(event: MouseEvent) {
    event.stopPropagation();
    playGameSelectSound();
    onEnter();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && ready) {
      onEnter();
    }
  }

  // 開いた直後に最初の操作部品へ枠を出さないよう、面そのものを選んでおく。Tab で面の中の操作へ進める。
  function focusSurface(event: Event) {
    event.preventDefault();
    surfaceRef.current?.focus();
  }

  return (
    <Dialog open={title.status !== "hidden"} onOpenChange={handleOpenChange}>
      <DialogPortal>
        <DialogPrimitive.Content
          ref={surfaceRef}
          aria-describedby={undefined}
          data-browser-surface="self"
          onOpenAutoFocus={focusSurface}
          onClick={enter}
          onKeyDown={enterByKey}
          className="fixed inset-0 z-(--layer-overlay) flex flex-col overflow-y-auto bg-brand [--muted-foreground:var(--brand-muted-foreground)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] font-ui outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-(--duration-normal) data-[state=closed]:ease-exit motion-reduce:animate-none"
        >
          {/* 設定を開く操作で入らないよう、押した操作を面へ伝えない。 */}
          <div
            onClick={stopPropagation}
            className="absolute top-[calc(env(safe-area-inset-top)+0.75rem)] right-[calc(env(safe-area-inset-right)+0.75rem)] sm:right-[calc(env(safe-area-inset-right)+1.5rem)]"
          >
            <SettingsLink />
          </div>

          <div
            className="app-title"
            style={{ "--game-count": games.length } as CSSProperties}
          >
            <DialogTitle className="app-title__logo">
              <BrandMark size="title" />
            </DialogTitle>

            <ul className="app-title__games">
              {games.map((game) => (
                <li key={game.to} className="app-title__game">
                  {/* 読み込み中も同じ要素のまま押せなくし、入れるようになったときにピクトグラムを描き直さない。 */}
                  <Link
                    to={game.to}
                    aria-label={`${game.name}を遊ぶ`}
                    inert={!ready}
                    onClick={enterGame}
                    className="flex size-full items-center justify-center bg-frame-rail p-[9%] transition-opacity hover:opacity-85 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <GamePictogramPlate source={game.pictogram} />
                  </Link>
                  {game.isUnreleased && (
                    <Badge
                      variant="outline"
                      className="pointer-events-none absolute bg-background -bottom-3 left-1/2 -translate-x-1/2"
                    >
                      未公開
                    </Badge>
                  )}
                </li>
              ))}
            </ul>

            <div className="app-title__start">
              <div className="flex h-10 w-40 items-center justify-center">
                {title.status === "loading" ? (
                  <Progress
                    value={Math.round(title.progressRatio * 100)}
                    aria-label="効果音の読み込み"
                    appearance="launch"
                  />
                ) : (
                  <Button
                    type="button"
                    variant="title-entry"
                    size="fill"
                    onClick={enter}
                  >
                    タップしてはじめる
                  </Button>
                )}
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
