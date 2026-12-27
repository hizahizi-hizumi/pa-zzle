import { X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import type { GamePictogramSource } from "@/components/GamePictogram";
import { GamePictogramPlate } from "@/components/GamePictogramPlate";
import { HowToPlayTabContent } from "@/components/HowToPlayOverlay/HowToPlayTabContent";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { HowToPlayTutorialButton } from "@/components/HowToPlayTutorialButton";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
import type { PlayGroundDesign } from "@/components/PlayGroundOverlay";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type HowToPlayGame = {
  name: string;
  pictogram: GamePictogramSource;
};

type HowToPlayOverlayProps = {
  open: boolean;
  game: HowToPlayGame;
  groundDesign: PlayGroundDesign;
  description: string;
  goal: ReactNode;
  rules: ReactNode;
  operations: ReactNode;
  scoring: ReactNode;
  onClose: () => void;
  onOpenTutorial?: () => void;
};

const tabs = [
  { value: "rules", label: "ルール" },
  { value: "operations", label: "操作" },
  { value: "scoring", label: "採点" },
] as const;

type HowToPlayTab = (typeof tabs)[number]["value"];

function isHowToPlayTab(value: string): value is HowToPlayTab {
  return tabs.some((candidate) => candidate.value === value);
}

// display: none にすると、非表示の間も保持したいCSSアニメーションが表示時に流れ直す。
const hiddenPaneMaxLgClassName =
  "max-lg:invisible max-lg:absolute max-lg:inset-x-0 max-lg:top-0 max-lg:h-0 max-lg:overflow-hidden";

export function HowToPlayOverlay({
  open,
  game,
  groundDesign,
  description,
  goal,
  rules,
  operations,
  scoring,
  onClose,
  onOpenTutorial,
}: HowToPlayOverlayProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<HowToPlayTab>("rules");
  const [shownOpen, setShownOpen] = useState(open);
  const [exampleSelections] = useState(createHowToPlayExampleSelections);

  // 閉じる間は消えていく中身を替えないよう、ルールのタブへは閉じるときではなく開くときに戻す。
  if (open !== shownOpen) {
    setShownOpen(open);
    if (open) {
      setTab("rules");
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      onClose();
    }
  }

  // 開いた直後に閉じるボタンへフォーカスを入れると、その枠が帯の右上に大きく出るので、見出しへ置く。
  // 見出しは操作する所ではないので、開いた直後のフォーカス輪郭を出さない。
  function handleOpenAutoFocus(event: Event) {
    event.preventDefault();
    titleRef.current?.focus();
  }

  function handleEscapeKeyDown(event: KeyboardEvent) {
    if (exampleSelections.cancelAll()) {
      event.preventDefault();
    }
  }

  function handleTabChange(value: string) {
    if (!isHowToPlayTab(value)) {
      return;
    }
    setTab(value);
    if (scrollerRef.current !== null) {
      scrollerRef.current.scrollTop = 0;
    }
  }

  const purpose = (
    // HowToPlayRule の space-y-3 と間をそろえ、ゴールと最初のルールの面の上端を合わせる。
    <div className="flex flex-col gap-6 lg:h-full lg:gap-3">
      <p className="text-balance text-body">
        <HowToPlayPhrases text={description} />
      </p>
      {}
      <div
        className={cn(
          // 盤面が置き場所の幅と残りの高さを参照し、下のボタンの段を --how-to-play-goal-below で高さから除けるようにする。
          "@container lg:min-h-0 lg:flex-1 lg:[container-type:size]",
          onOpenTutorial && "[--how-to-play-goal-below:--spacing(14)]",
        )}
      >
        <div className="flex w-full flex-col gap-3 lg:w-fit lg:max-w-full">
          <div className="flex justify-center">{goal}</div>
          {onOpenTutorial ? (
            <HowToPlayTutorialButton onOpenTutorial={onOpenTutorial} />
          ) : null}
        </div>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        {...getPlaySceneAttributes(groundDesign)}
        presentation="full-screen"
        showCloseButton={false}
        onOpenAutoFocus={handleOpenAutoFocus}
        onEscapeKeyDown={handleEscapeKeyDown}
      >
        <HowToPlayExampleSelectionsContext value={exampleSelections}>
          <div className="flex min-h-0 flex-1 flex-col pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-pretty [text-spacing-trim:trim-start]">
            {}
            <header className="mx-auto flex min-h-14 w-full max-w-7xl shrink-0 items-center gap-2 px-4 pt-2 lg:px-8">
              <span className="size-10 shrink-0">
                <GamePictogramPlate source={game.pictogram} />
              </span>
              <DialogTitle ref={titleRef} tabIndex={-1} size="banner">
                {game.name}
                <span className="sr-only">の遊び方</span>
              </DialogTitle>
              <DialogDescription className="sr-only">
                {description.replaceAll("/", "")}
              </DialogDescription>
              {/* 閉じるの×の字面の右端を、タブの列の右端にそろえる。 */}
              <div className="ml-auto -me-4 flex shrink-0">
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label="閉じる"
                  >
                    <X />
                  </Button>
                </DialogClose>
              </div>
            </header>

            <Tabs
              value={tab}
              onValueChange={handleTabChange}
              className="min-h-0 w-full flex-1 gap-0"
            >
              {/* 最初のルールの見出しを見せつつ、小さい画面でも盤面を小さくしすぎないための上限。 */}
              {/* 上限はタブの中身にも渡し、例の盤面をゴールの盤面より大きくしないときに使えるようにする。 */}
              <div
                // position: fixed の演出は overflow だけでは切れないので clip-path で切る。フォーカス先が固定タブの下に隠れないよう scroll-pt を取る。
                ref={scrollerRef}
                className="relative mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 max-lg:[--how-to-play-goal-board-max:max(calc(100svh-24rem),70vw)] content-start scroll-pt-11 overflow-x-hidden overflow-y-auto [clip-path:inset(0)] lg:grid-cols-[minmax(0,1fr)_--spacing(160)] lg:grid-rows-[auto_minmax(0,1fr)] lg:content-stretch lg:gap-x-12 lg:overflow-hidden lg:px-8"
              >
                {/* 下線はタブの枠（1px）の内側の下端から 5px 下、つまりタブの下端から 4px 下に引かれるので、タブの下に区切り線を除いて 3px を空ける。 */}
                <div className="sticky top-0 z-10 flex h-11 items-end border-b-(length:--border-width-normal) bg-background px-4 pb-[3px] lg:static lg:col-start-2 lg:row-start-1 lg:px-0">
                  <TabsList variant="line" layout="section">
                    {tabs.map(({ value, label }) => (
                      <TabsTrigger key={value} value={value}>
                        {label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
                {/* 広い画面では、左の列をタブの列の高さから始めずに盤面へ高さを残し、一文の上端だけを、タブの列（h-11）と中身の上の余白（pt-8）の分下げて、右の最初のルールの一文の上端にそろえる。 */}
                <div
                  className={cn(
                    "isolate px-4 pt-6 pb-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:min-h-0 lg:px-0 lg:pt-[calc(--spacing(11)+--spacing(8))] lg:pb-8",
                    tab !== "rules" && hiddenPaneMaxLgClassName,
                  )}
                >
                  {purpose}
                </div>
                <HowToPlayTabContent value="rules">
                  <div className="space-y-12">{rules}</div>
                </HowToPlayTabContent>
                <HowToPlayTabContent value="operations">
                  <div className="space-y-16">{operations}</div>
                </HowToPlayTabContent>
                <HowToPlayTabContent value="scoring">
                  <div className="space-y-16">{scoring}</div>
                </HowToPlayTabContent>
              </div>
            </Tabs>
          </div>
        </HowToPlayExampleSelectionsContext>
      </DialogContent>
    </Dialog>
  );
}
