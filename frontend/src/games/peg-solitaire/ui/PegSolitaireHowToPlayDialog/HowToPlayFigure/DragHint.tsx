import { HowToPlayTraceHint } from "@/components/HowToPlayTraceHint";
import { cn } from "@/lib/utils";

type DragHintProps = {
  toRight: boolean;
};

/** 引く例の盤は1行なので、元の穴から跳び先の穴までの3つ分を横に囲む。 */
export function DragHint({ toRight }: DragHintProps) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute inset-y-0 w-[300%] [container-type:size]",
        toRight ? "left-0" : "right-0",
      )}
    >
      <HowToPlayTraceHint direction={toRight ? "right" : "left"} />
    </span>
  );
}
