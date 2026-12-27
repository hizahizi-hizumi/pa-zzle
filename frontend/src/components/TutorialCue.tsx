import { Check, Pointer } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import {
  TutorialCueRouteHand,
  type TutorialCueRoutePoint,
} from "@/components/TutorialCue/TutorialCueRouteHand";
import { cn } from "@/lib/utils";

export const TUTORIAL_CUE_HAND_ATTRIBUTE = "data-tutorial-cue-hand";

export type TutorialCueSwipeDirection = "up" | "down" | "left" | "right";

/** 指がなぞって着く所の、始めの所からのずれ。CSS の長さで渡す。 */
export type TutorialCueTraceOffset = { x: string; y: string };

type TutorialCuePointerMotion =
  | {
      swipe?: TutorialCueSwipeDirection;
      /** 滑る長さを、印の枠いくつ分かで表した数。着く所の印まで届かせるときに渡す。動きを減らす設定では、始める所を指したままにする。 */
      swipeSpan?: number;
      traceTo?: undefined;
      route?: undefined;
    }
  | {
      swipe?: undefined;
      swipeSpan?: undefined;
      /** 渡すと、指が始めの所からここまでなぞる。縦と横に同時に動かすときに渡す。動きを減らす設定では、始める所を指したままにする。 */
      traceTo?: TutorialCueTraceOffset;
      route?: undefined;
    }
  | {
      swipe?: undefined;
      swipeSpan?: undefined;
      traceTo?: undefined;
      /** 印の置き場所から始まる折れ曲がった道を、指でなぞって見せる。動きがやり直されないよう、同じ道の間は同じ配列を渡す。 */
      route: readonly TutorialCueRoutePoint[];
    };

type TutorialCuePointerProps = {
  kind: "pointer";
  recallId: number | null;
  placement?: "below" | "center";
  outlined?: boolean;
} & TutorialCuePointerMotion;

type TutorialCueKindProps =
  | { kind: "mark"; recallId: number | null }
  | TutorialCuePointerProps
  | { kind: "acknowledgement"; id: number }
  | {
      kind: "achievement";
      /** `corner` は、上の縁の中央に数字や上の物がある所で、それを隠さないよう右上の角に置く。 */
      placement?: "edge" | "corner";
    };

export type TutorialCueGround = "theme" | "dark" | "light";

type TutorialCueProps = TutorialCueKindProps & { ground?: TutorialCueGround };

const groundClassNames = {
  dark: "contents rounded-[inherit] [--foreground:rgb(255_255_255/0.92)]",
  light:
    "contents rounded-[inherit] [--background:oklch(1_0_0)] [--foreground:oklch(0.145_0_0)] [--ring:oklch(0.4_0_0)]",
} as const satisfies Record<Exclude<TutorialCueGround, "theme">, string>;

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

const swipeOffsets = {
  up: { property: "--tutorial-swipe-y", frameLength: "-100cqh" },
  down: { property: "--tutorial-swipe-y", frameLength: "100cqh" },
  left: { property: "--tutorial-swipe-x", frameLength: "-100cqw" },
  right: { property: "--tutorial-swipe-x", frameLength: "100cqw" },
} as const satisfies Record<
  TutorialCueSwipeDirection,
  { property: string; frameLength: string }
>;

/** 指の動く長さを、滑る向きの決まった長さのほかで決めるときの値。 */
function getPointerMotionStyle({
  swipe,
  swipeSpan,
  traceTo,
}: TutorialCuePointerMotion): CSSProperties | undefined {
  if (traceTo) {
    return {
      "--tutorial-swipe-x": traceTo.x,
      "--tutorial-swipe-y": traceTo.y,
    } as CSSProperties;
  }
  if (swipe && swipeSpan !== undefined) {
    const { property, frameLength } = swipeOffsets[swipe];
    return {
      [property]: `calc(${swipeSpan} * ${frameLength})`,
    } as CSSProperties;
  }
  return undefined;
}

export function TutorialCue({ ground = "theme", ...props }: TutorialCueProps) {
  const cue = renderCue(props);
  if (ground === "theme") {
    return cue;
  }
  // 置き場所の角丸を受け継いで描く印のために、包みも角丸を受け継ぐ。
  return <span className={groundClassNames[ground]}>{cue}</span>;
}

function renderPointer(props: TutorialCuePointerProps): ReactNode {
  const moves = props.swipe !== undefined || props.traceTo !== undefined;
  // 指は盤面の物の中に描くので、盤面の覆いより上へは出せない。抜いた物の外へ出た指が覆いで薄く分かれないよう、指の所も丸く抜く。
  const handAttribute = { [TUTORIAL_CUE_HAND_ATTRIBUTE]: "" };
  const icon = (
    <Pointer className="size-8 fill-background stroke-foreground drop-shadow-sm" />
  );
  // 指先で、下の縁の中央か、押す物の中央を指す。指先はアイコンの中央より少し左にある。
  const pointer = (
    <span
      key={`pointer-${props.recallId}`}
      aria-hidden="true"
      data-tutorial-cue="pointer"
      data-placement={props.placement ?? "below"}
      data-swipe={props.swipe}
      className={cn(
        "pointer-events-none absolute z-10 -ml-3.5 flex size-8 origin-top",
        // 中を指すときは、置いた物を隠さないよう、中央より右下に指先を置く。
        props.placement === "center"
          ? "top-[60%] left-[60%]"
          : "top-full left-1/2",
        props.recallId !== null &&
          "animate-in zoom-in-300 duration-(--duration-slow) ease-celebrate motion-reduce:animate-none",
      )}
    >
      {props.route ? (
        <TutorialCueRouteHand
          {...handAttribute}
          route={props.route}
          className="flex size-8"
        >
          {icon}
        </TutorialCueRouteHand>
      ) : (
        <span
          {...handAttribute}
          className={cn(
            "flex size-8 motion-reduce:animate-none",
            moves ? "animate-tutorial-swipe" : "animate-tutorial-tap",
            props.swipe &&
              props.swipeSpan === undefined &&
              swipeClassNames[props.swipe],
          )}
          style={getPointerMotionStyle(props)}
        >
          {/* 中央の丸い波紋は、盤面の丸いタイルなどに見えるため出さない。 */}
          {props.placement !== "center" && !moves && (
            <span className="absolute -top-2 left-0.5 size-6 animate-tutorial-tap-ripple rounded-full border-(length:--border-width-strong) border-foreground opacity-0 motion-reduce:animate-none" />
          )}
          {icon}
        </span>
      )}
    </span>
  );
  return props.swipeSpan === undefined && props.route === undefined ? (
    pointer
  ) : (
    // 印の枠の大きさを、滑る長さと通る所の単位にする。
    <span className="pointer-events-none absolute inset-0 z-10 [container-type:size]">
      {pointer}
    </span>
  );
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
                  // 暗い地の上でも輪郭が沈まないよう、外側に地の色の縁を添える。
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
          {props.kind === "pointer" && renderPointer(props)}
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
          {/* 仕上げた物を隠さないよう、印は置き場所の上の縁に載せる。 */}
          <span
            aria-hidden="true"
            data-tutorial-cue="achievement"
            data-placement={props.placement ?? "edge"}
            className={cn(
              "pointer-events-none absolute z-10 flex size-5 animate-in items-center justify-center rounded-full bg-foreground text-background duration-(--duration-slow) ease-celebrate zoom-in-0 motion-reduce:animate-none",
              props.placement === "corner"
                ? "-top-2.5 -right-2.5"
                : "-top-3 left-1/2 -ml-2.5",
            )}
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
