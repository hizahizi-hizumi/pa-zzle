import type { ReactNode } from "react";

import { useHeldTouchTap } from "@/components/held-touch-tap";
import { PlayToolButton } from "@/components/PlayToolButton";

type PlayInputToggleProps<Value extends string> = {
  /** 何を切り替えるか。読み上げで、並びの名前になる。 */
  accessibleName: string;
  options: readonly { value: Value; content: ReactNode }[];
  selected: Value;
  disabled: boolean;
  onSelect: (value: Value) => void;
  renderOverlay?: (value: Value) => ReactNode;
};

function leaveToWrapper() {}

/** 盤面を押したときにすることを、盤面の下に並べたボタンから1つ選ぶ切り替え。指を離す前に盤面へ触れても、先に切り替わる。 */
export function PlayInputToggle<Value extends string>({
  accessibleName,
  options,
  selected,
  disabled,
  onSelect,
  renderOverlay,
}: PlayInputToggleProps<Value>) {
  const { getTapHandlers } = useHeldTouchTap();

  return (
    <div role="group" aria-label={accessibleName} className="flex w-full">
      {options.map(({ value, content }) => (
        // 見える面より上下に広げた範囲で離した指と、離す前に次の指がほかへ触れた押し方の両方を受けるため、押せる範囲と同じ大きさの囲みで受ける。
        <div
          key={value}
          className="-my-2.5 min-w-0 flex-1 py-2.5 focus-within:z-10"
          {...(disabled ? {} : getTapHandlers(() => onSelect(value)))}
        >
          <PlayToolButton
            active={value === selected}
            disabled={disabled}
            overlay={renderOverlay?.(value)}
            onClick={leaveToWrapper}
          >
            {content}
          </PlayToolButton>
        </div>
      ))}
    </div>
  );
}
