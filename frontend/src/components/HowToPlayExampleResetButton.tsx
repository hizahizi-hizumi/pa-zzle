import { CirclePlay, type LucideIcon, RefreshCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export type HowToPlayExampleResetAction = "reset" | "replay";

const actions = {
  reset: { Icon: RefreshCcw, label: "例を元に戻す" },
  replay: { Icon: CirclePlay, label: "最初から見せ直す" },
} as const satisfies Record<
  HowToPlayExampleResetAction,
  { Icon: LucideIcon; label: string }
>;

type HowToPlayExampleResetButtonProps = {
  action?: HowToPlayExampleResetAction;
  changed: boolean;
  label?: string;
  onPress: () => void;
};

export function HowToPlayExampleResetButton({
  action = "reset",
  changed,
  label,
  onPress,
}: HowToPlayExampleResetButtonProps) {
  const { Icon, label: defaultLabel } = actions[action];
  return (
    // 出し入れで周りの位置を動かさないよう、変わっていない間も場所を保つ。
    <span className={changed ? "flex" : "invisible flex"}>
      <Button
        type="button"
        variant="outline"
        size="icon-touch"
        aria-label={label ?? defaultLabel}
        disabled={!changed}
        onClick={onPress}
      >
        <Icon aria-hidden />
      </Button>
    </span>
  );
}
