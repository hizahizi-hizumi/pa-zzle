import { X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import { GamePictogram } from "@/components/GamePictogram";
import { HowToPlayTabContent } from "@/components/HowToPlayOverlay/HowToPlayTabContent";
import { HowToPlayPhrases } from "@/components/HowToPlayPhrases";
import { HowToPlayTutorialButton } from "@/components/HowToPlayTutorialButton";
import {
  createHowToPlayExampleSelections,
  HowToPlayExampleSelectionsContext,
} from "@/components/how-to-play-example-selection";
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
  pictogramSvg: string;
};

type HowToPlayOverlayProps = {
  open: boolean;
  game: HowToPlayGame;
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

const hiddenPaneMaxLgClassName =
  "max-lg:invisible max-lg:absolute max-lg:inset-x-0 max-lg:top-0 max-lg:h-0 max-lg:overflow-hidden";

export function HowToPlayOverlay({
  open,
  game,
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
    <div className="flex flex-col gap-6 lg:h-full lg:gap-3">
      <p className="text-balance text-body">
        <HowToPlayPhrases text={description} />
      </p>
      { }
      { }
      <div
        className={cn(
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
        presentation="full-screen"
        showCloseButton={false}
        onOpenAutoFocus={handleOpenAutoFocus}
        onEscapeKeyDown={handleEscapeKeyDown}
      >
        <HowToPlayExampleSelectionsContext value={exampleSelections}>
          <div className="flex min-h-0 flex-1 flex-col text-pretty [text-spacing-trim:trim-start]">
            { }
            <header className="mx-auto flex min-h-14 w-full max-w-7xl shrink-0 items-center gap-2 px-4 pt-2 lg:px-8">
              <span className="size-8 shrink-0">
                <GamePictogram svg={game.pictogramSvg} />
              </span>
              <DialogTitle ref={titleRef} tabIndex={-1} size="banner">
                {game.name}
                <span className="sr-only">の遊び方</span>
              </DialogTitle>
              <DialogDescription className="sr-only">
                {description.replaceAll("/", "")}
              </DialogDescription>
              { }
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
              { }
              { }
              <div
                ref={scrollerRef}
                className="relative mx-auto grid min-h-0 w-full max-w-7xl flex-1 grid-cols-1 max-lg:[--how-to-play-goal-board-max:max(calc(100svh-24rem),70vw)] content-start scroll-pt-11 overflow-x-hidden overflow-y-auto [clip-path:inset(0)] lg:grid-cols-[minmax(0,1fr)_--spacing(160)] lg:grid-rows-[auto_minmax(0,1fr)] lg:content-stretch lg:gap-x-12 lg:overflow-hidden lg:px-8"
              >
                { }
                { }
                { }
                <div className="sticky top-0 z-10 flex h-11 items-end border-b-(length:--border-width-normal) bg-background px-4 pb-[3px] lg:static lg:col-start-2 lg:row-start-1 lg:px-0">
                  <TabsList variant="line" layout="section">
                    {tabs.map(({ value, label }) => (
                      <TabsTrigger key={value} value={value}>
                        {label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
                { }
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
                { }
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
