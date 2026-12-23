import {
  type Make24WorldChoice,
  make24WorldChoices,
} from "@/games/make-24/ui/worlds/world-ids";
import { cn } from "@/lib/utils";

type WorldSwitcherProps = {
  choice: Make24WorldChoice;
  onChoose: (choice: Make24WorldChoice) => void;
};

/** 待ったの右の空きに収まる大きさにする。 */
export function WorldSwitcher({ choice, onChoose }: WorldSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="試作の世界"
      className="fixed right-2 bottom-4 z-(--layer-overlay) grid grid-cols-4 gap-px overflow-hidden rounded-md bg-neutral-400 font-ui text-xs shadow-md"
    >
      {make24WorldChoices.map((candidate) => (
        <button
          key={candidate}
          type="button"
          aria-pressed={candidate === choice}
          onClick={(event) => {
            // 切り替えた後のキー操作を、すぐ盤面で受けられるようにする。
            event.currentTarget.blur();
            onChoose(candidate);
          }}
          className={cn(
            "h-6 w-8 touch-manipulation select-none font-bold",
            candidate === choice
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-900",
          )}
        >
          {candidate === "now" ? "今" : candidate.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
