import { XIcon } from "lucide-react";
import { VisuallyHidden } from "radix-ui";
import { useId } from "react";
import type { GameHomeLayerControl } from "@/app/game-home/GameHomeScreen/use-game-home-layers";
import { useHeaderLayerSheet } from "@/app/game-home/GameHomeScreen/use-header-layer-sheet";
import { ZukanFilterPanel } from "@/app/game-home/GameHomeScreen/ZukanFilter/ZukanFilterPanel";
import type { ZukanFilterFeatureAxis } from "@/app/game-home/GameHomeScreen/zukan-filter-appearance";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  countZukanFilterConditions,
  noZukanFilterConditions,
  type ZukanFilterConditions,
  type ZukanFilterOptionCounts,
  type ZukanPerformanceAxis,
} from "@/features/zukan/zukan-filter";

type ZukanFilterProps = GameHomeLayerControl & {
  conditions: ZukanFilterConditions;
  matchedCount: number;
  featureAxes: readonly ZukanFilterFeatureAxis[];
  performanceAxes: readonly ZukanPerformanceAxis[];
  optionCounts: ZukanFilterOptionCounts;
  unfilteredOptionCounts: ZukanFilterOptionCounts;
  onConditionsChange: (conditions: ZukanFilterConditions) => void;
};

export function ZukanFilter({
  conditions,
  matchedCount,
  featureAxes,
  performanceAxes,
  optionCounts,
  unfilteredOptionCounts,
  open,
  onOpenChange,
  anchorRef,
  onConditionsChange,
}: ZukanFilterProps) {
  const isSheet = useHeaderLayerSheet();
  const titleId = useId();
  const isFiltering = countZukanFilterConditions(conditions) > 0;

  const panel = (
    <ZukanFilterPanel
      conditions={conditions}
      featureAxes={featureAxes}
      performanceAxes={performanceAxes}
      optionCounts={optionCounts}
      unfilteredOptionCounts={unfilteredOptionCounts}
      onConditionsChange={onConditionsChange}
    />
  );
  const summary = (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <p className="text-supporting text-muted-foreground" aria-live="polite">
        {isFiltering && (
          <>
            該当{" "}
            <span className="font-medium text-foreground tabular-nums">
              {matchedCount}
            </span>
            問
          </>
        )}
      </p>
      {/* 押した解除が押せなくなってもフォーカスを見失わないよう、条件が無い間も押せないことを示すだけにする。 */}
      <Button
        variant="outline"
        size="sm"
        aria-disabled={!isFiltering}
        onClick={() => {
          if (isFiltering) {
            onConditionsChange(noZukanFilterConditions);
          }
        }}
      >
        解除
      </Button>
    </div>
  );

  if (isSheet) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" layout="sections" showCloseButton={false}>
          <SheetHeader layout="inline">
            <SheetTitle>絞り込み</SheetTitle>
            <VisuallyHidden.Root asChild>
              <SheetDescription>
                条件に当たる問題を台紙の前に集めます。
              </SheetDescription>
            </VisuallyHidden.Root>
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon"
                touchTarget="expanded"
                aria-label="閉じる"
              >
                <XIcon aria-hidden="true" />
              </Button>
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 overflow-y-auto px-4 pb-2">{panel}</div>
          <SheetFooter variant="bar">{summary}</SheetFooter>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent align="end" size="wide" aria-labelledby={titleId}>
        <div className="grid gap-3">
          <h2 id={titleId} className="font-semibold">
            絞り込み
          </h2>
          {panel}
          <div className="border-t pt-3">{summary}</div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
