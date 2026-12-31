import {
  ChartLine,
  CircleHelp,
  InfoIcon,
  LayoutGridIcon,
  ListFilterIcon,
  MenuIcon,
} from "lucide-react";
import { type RefObject, useRef } from "react";
import type { GameHomeLayer } from "@/app/game-home/GameHomeScreen/use-game-home-layers";
import { AppMenuItems } from "@/app/navigation/AppMenuItems";
import { HomeScreenGuideUnseenDot } from "@/app/navigation/HomeScreenGuideUnseenDot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type GameHomeMenuItem = "howToPlay" | "performance" | GameHomeLayer;

type GameHomeMenuProps = {
  gameId: string;
  buttonRef: RefObject<HTMLButtonElement | null>;
  filterConditionCount: number;
  onChoose: (item: GameHomeMenuItem) => void;
};

export function GameHomeMenu({
  gameId,
  buttonRef,
  filterConditionCount,
  onChoose,
}: GameHomeMenuProps) {
  // 選んだ項目は、メニューが閉じ切ってから開く。閉じていくメニューがフォーカスを取り戻すと、開いたばかりのポップオーバーが外へのフォーカスで閉じるため。
  const chosenItemRef = useRef<GameHomeMenuItem | null>(null);
  const isFiltering = filterConditionCount > 0;
  const filterLabel = isFiltering
    ? `絞り込み、条件${filterConditionCount}つ`
    : "絞り込み";

  function chooseItem(item: GameHomeMenuItem) {
    chosenItemRef.current = item;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={buttonRef}
          type="button"
          variant="quiet"
          size="sm"
          touchTarget="expanded"
          aria-label={
            isFiltering
              ? `メニュー、絞り込みの条件${filterConditionCount}つ`
              : "メニュー"
          }
        >
          {/* 条件を付け外ししてもボタンの大きさとアイコンの位置を変えないよう、条件の数の印はアイコンの前に常に置き、条件が無い間は見えなくする。 */}
          <span
            aria-hidden="true"
            data-condition-count-mark=""
            className={isFiltering ? "inline-flex" : "invisible inline-flex"}
          >
            <Badge>
              <span className="tabular-nums">{filterConditionCount}</span>
            </Badge>
          </span>
          <MenuIcon aria-hidden="true" />
          <span className="absolute top-1 right-1.5">
            <HomeScreenGuideUnseenDot />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          const item = chosenItemRef.current;
          if (item !== null) {
            chosenItemRef.current = null;
            event.preventDefault();
            onChoose(item);
          }
        }}
      >
        <DropdownMenuItem onSelect={() => chooseItem("howToPlay")}>
          <CircleHelp aria-hidden="true" />
          遊び方
        </DropdownMenuItem>
        <DropdownMenuItem
          // PC の幅では、状態ごとの数の行に名前が出ている。
          className="lg:hidden"
          onSelect={() => chooseItem("legend")}
        >
          <InfoIcon aria-hidden="true" />
          見方
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => chooseItem("levels")}>
          <LayoutGridIcon aria-hidden="true" />
          全レベル
        </DropdownMenuItem>
        <DropdownMenuItem
          aria-label={filterLabel}
          onSelect={() => chooseItem("filter")}
        >
          <ListFilterIcon aria-hidden="true" />
          絞り込み
          {isFiltering && (
            <span aria-hidden="true" className="ms-auto inline-flex ps-4">
              <Badge>
                <span className="tabular-nums">{filterConditionCount}</span>
              </Badge>
            </span>
          )}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => chooseItem("performance")}>
          <ChartLine aria-hidden="true" />
          成績
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <AppMenuItems gameId={gameId} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
