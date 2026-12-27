import { Eraser, Pencil, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { useTouchTap } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

export const M: string =
  (globalThis as { __v?: { m?: string } }).__v?.m ?? "1";

type Props = { on: boolean; disabled: boolean; onToggle: () => void };

const face = (on: boolean) =>
  on ? "bg-play-line text-play-touch" : "bg-play-touch text-play-given";

export function Round({
  on = false,
  disabled,
  label,
  onPress,
  children,
}: {
  on?: boolean;
  disabled: boolean;
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const { getTapHandlers } = useTouchTap();
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className={cn(
        "inline-flex size-12 shrink-0 items-center justify-center rounded-full disabled:bg-transparent disabled:opacity-50",
        face(on),
      )}
      {...getTapHandlers(onPress)}
    >
      {children}
    </button>
  );
}

function MiniDigits() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7">
      {[1, 2, 3, 4].map((d, i) => (
        <text
          key={d}
          x={6 + (i % 2) * 12}
          y={10 + Math.floor(i / 2) * 11.5}
          fontSize={11}
          fontWeight={500}
          textAnchor="middle"
          fill="currentColor"
        >
          {d}
        </text>
      ))}
    </svg>
  );
}

export function MemoTrial({ on, disabled, onToggle }: Props) {
  const { getTapHandlers } = useTouchTap();
  const tap = getTapHandlers(onToggle);
  if (M === "1") {
    return (
      <Round on={on} disabled={disabled} label="メモ" onPress={onToggle}>
        <Pencil className="size-5.5" strokeWidth={1.5} />
      </Round>
    );
  }
  if (M === "2") {
    return (
      <Round on={on} disabled={disabled} label="メモ" onPress={onToggle}>
        <MiniDigits />
      </Round>
    );
  }
  if (M === "3") {
    return (
      <button type="button" aria-label="メモ" disabled={disabled} className="flex h-12 disabled:opacity-50" {...tap}>
        <span className={cn("flex w-14 items-center justify-center font-sans text-2xl leading-none", face(!on))}>5</span>
        <span className={cn("flex w-14 items-center justify-center", face(on))}>
          <MiniDigits />
        </span>
      </button>
    );
  }
  if (M === "4") {
    return (
      <button
        type="button"
        aria-label="メモ"
        disabled={disabled}
        className={cn("flex h-12 w-24 items-center p-1 disabled:opacity-50", on ? "justify-end bg-play-line" : "justify-start bg-play-recess")}
        {...tap}
      >
        <span className="flex h-full w-11 items-center justify-center bg-play-touch text-play-given">
          <Pencil className="size-5" strokeWidth={1.5} />
        </span>
      </button>
    );
  }
  return (
    <Bare label="メモ" on={on} disabled={disabled} onPress={onToggle}>
      <Pencil className="size-6" strokeWidth={1.5} />
    </Bare>
  );
}

function Bare({
  label,
  on = false,
  disabled,
  onPress,
  children,
}: {
  label: string;
  on?: boolean;
  disabled: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const { getTapHandlers } = useTouchTap();
  return (
    <button
      type="button"
      disabled={disabled}
      className="flex h-14 w-14 flex-col items-center justify-center gap-1 font-medium font-ui text-[0.6875rem] text-play-given leading-none disabled:opacity-40"
      {...getTapHandlers(onPress)}
    >
      <span className={cn("flex size-8 items-center justify-center rounded-full", on && "bg-play-line text-play-touch [&>svg]:size-5")}>
        {children}
      </span>
      {label}
    </button>
  );
}

export function UndoTrial({ disabled, onUndo }: { disabled: boolean; onUndo: () => void }) {
  return M === "5" ? (
    <Bare label="待った" disabled={disabled} onPress={onUndo}>
      <Undo2 className="size-6" strokeWidth={1.5} />
    </Bare>
  ) : (
    <Round label="待った" disabled={disabled} onPress={onUndo}>
      <Undo2 className="size-6" strokeWidth={1.5} />
    </Round>
  );
}

export function EraseTrial({ disabled, onErase }: { disabled: boolean; onErase: () => void }) {
  return M === "5" ? (
    <Bare label="消す" disabled={disabled} onPress={onErase}>
      <Eraser className="size-6" strokeWidth={1.5} />
    </Bare>
  ) : (
    <Round label="消す" disabled={disabled} onPress={onErase}>
      <Eraser className="size-6" strokeWidth={1.5} />
    </Round>
  );
}
