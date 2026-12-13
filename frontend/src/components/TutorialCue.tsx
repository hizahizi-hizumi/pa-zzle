import { Check, Pointer } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const TUTORIAL_CUE_HAND_ATTRIBUTE = "data-tutorial-cue-hand";

export type TutorialCueSwipeDirection = "up" | "down" | "left" | "right";

type TutorialCueKindProps =
  | { kind: "mark"; recallId: number | null }
  | {
      kind: "pointer";
      recallId: number | null;
      placement?: "below" | "center";
      swipe?: TutorialCueSwipeDirection;
      outlined?: boolean;
    }
  | { kind: "acknowledgement"; id: number }
  | { kind: "achievement" };

export type TutorialCueGround = "theme" | "dark";

type TutorialCueProps = TutorialCueKindProps & { ground?: TutorialCueGround };

const darkGroundClassName =
  "contents rounded-[inherit] [--foreground:rgb(255_255_255/0.92)]";

const fillPlacementClassName =
  "pointer-events-none absolute inset-0 rounded-[inherit]";

const fadeAwayClassName =
  "fill-mode-forwards animate-out fade-out-0 delay-(--duration-slow) duration-(--duration-slow) ease-standard";

const swipeClassNames = {
  up: "[--tutorial-swipe-y:-2.25rem] motion-reduce:-translate-y-9",
  down: "[--tutorial-swipe-y:2.25rem] motion-reduce:translate-y-9",
  left: "[--tutorial-swipe-x:-2.25rem] motion-reduce:-translate-x-9",
  right: "[--tutorial-swipe-x:2.25rem] motion-reduce:translate-x-9",
} as const satisfies Record<TutorialCueSwipeDirection, string>;

export function TutorialCue({ ground = "theme", ...props }: TutorialCueProps) {
  const cue = renderCue(props);
  if (ground === "theme") {
    return cue;
  }
  return <span className={darkGroundClassName}>{cue}</span>;
}

function renderCue(props: TutorialCueKindProps): ReactNode {
  switch (props.kind) {
    case "mark":
    case "pointer":
      return (
        <>
          {(props.kind === "mark" || props.outlined !== false) && (
            <>
              <span
                aria-hidden="true"
                data-tutorial-cue="mark"
                className={cn(
                  fillPlacementClassName,
                  "border-(length:--border-width-strong) border-ring ring-2 ring-background",
                )}
              />
              {props.recallId !== null && (
                <span
                  key={props.recallId}
                  aria-hidden="true"
                  data-tutorial-cue="recall"
                  className={cn(
                    fillPlacementClassName,
                    "border-(length:--border-width-strong) border-foreground",
                    fadeAwayClassName,
                  )}
                />
              )}
              {props.recallId !== null && (
                <span
                  key={`ring-${props.recallId}`}
                  aria-hidden="true"
                  className={cn(
                    fillPlacementClassName,
                    "animate-tutorial-recall-ring border-(length:--border-width-strong) border-foreground motion-reduce:hidden",
                  )}
                />
              )}
            </>
          )}
          {props.kind === "pointer" && (
            <span
              key={`pointer-${props.recallId}`}
              aria-hidden="true"
              data-tutorial-cue="pointer"
              data-placement={props.placement ?? "below"}
              data-swipe={props.swipe}
              className={cn(
                "pointer-events-none absolute z-10 -ml-3.5 flex size-8 origin-top",
                props.placement === "center"
                  ? "top-[60%] left-[60%]"
                  : "top-full left-1/2",
                props.recallId !== null &&
                  "animate-in zoom-in-300 duration-(--duration-slow) ease-celebrate motion-reduce:animate-none",
              )}
            >
              { }
              <span
                {...{ [TUTORIAL_CUE_HAND_ATTRIBUTE]: "" }}
                className={cn(
                  "flex size-8 motion-reduce:animate-none",
                  props.swipe
                    ? ["animate-tutorial-swipe", swipeClassNames[props.swipe]]
                    : "animate-tutorial-tap",
                )}
              >
                { }
                {props.placement !== "center" && !props.swipe && (
                  <span className="absolute -top-2 left-0.5 size-6 animate-tutorial-tap-ripple rounded-full border-(length:--border-width-strong) border-foreground opacity-0 motion-reduce:animate-none" />
                )}
                <Pointer className="size-8 fill-background stroke-foreground drop-shadow-sm" />
              </span>
            </span>
          )}
        </>
      );
    case "achievement":
      return (
        <>
          <span
            aria-hidden="true"
            className={cn(
              fillPlacementClassName,
              "animate-tutorial-achieve-ring border-(length:--border-width-strong) border-foreground motion-reduce:hidden",
            )}
          />
          { }
          <span
            aria-hidden="true"
            data-tutorial-cue="achievement"
            className="pointer-events-none absolute -top-3 left-1/2 z-10 -ml-2.5 flex size-5 animate-in items-center justify-center rounded-full bg-foreground text-background duration-(--duration-slow) ease-celebrate zoom-in-0 motion-reduce:animate-none"
          >
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        </>
      );
    case "acknowledgement":
      return (
        <span
          key={props.id}
          aria-hidden="true"
          data-tutorial-cue="acknowledgement"
          className={cn(
            fillPlacementClassName,
            "border-(length:--border-width-normal) border-foreground",
            fadeAwayClassName,
          )}
        />
      );
  }
}
