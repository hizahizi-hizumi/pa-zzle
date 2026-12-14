import { MouseRight, Pointer } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

export type HowToPlayPressHintFrame = "inside" | "edge" | "outside";

export type HowToPlayPressHintOutline =
  | "square"
  | "slightly-rounded"
  | "rounded"
  | "round"
  | "round-bottom";

export type HowToPlayPressHintPointer =
  | "center"
  | "fingertip-on-center"
  | "inside-corner"
  | "outside-corner"
  | "bottom-edge"
  | "none";

type PlacedPointer = Exclude<HowToPlayPressHintPointer, "none">;

export type HowToPlayPressHintCorner =
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left";

export type HowToPlayPressHintGesture = "press" | "secondary-press";

export type HowToPlayPressHintGround = "theme" | "light" | "dark";

type HowToPlayPressHintProps = {
  frame?: HowToPlayPressHintFrame;
  outline?: HowToPlayPressHintOutline;
  pointer?: HowToPlayPressHintPointer;
  corner?: HowToPlayPressHintCorner;
  gesture?: HowToPlayPressHintGesture;
  ground?: HowToPlayPressHintGround;
  // 親の :hover を使うため、押す物の要素の直下に置く。
  hoverPreview?: ReactNode;
};

const pointerRatios = {
  center: 0.4,
  "fingertip-on-center": 0.4,
  // 角の内側の指は中身を隠さないよう小さくする。
  "inside-corner": 0.3,
  "outside-corner": 0.4,
  "bottom-edge": 0.4,
} as const satisfies Record<PlacedPointer, number>;

const POINTER_MIN_PX = 14;
const POINTER_MAX_PX = 20;

/** lucide の Pointer の人差し指の先の、アイコンの箱の中の位置（箱の幅・高さに対する比）。 */
const FINGERTIP = { x: 0.33, y: 0.08 } as const;

const frameInsets = {
  inside: "calc(var(--how-to-play-hint-unit) * 0.1)",
  edge: "0px",
  outside: "calc(max(4px, var(--how-to-play-hint-unit) * 0.08) * -1)",
} as const satisfies Record<HowToPlayPressHintFrame, string>;

const outlineRadii = {
  square: "2px",
  "slightly-rounded": "calc(var(--how-to-play-hint-unit) * 0.1)",
  rounded: "22%",
  round: "9999px",
  "round-bottom": "0 0 9999px 9999px",
} as const satisfies Record<HowToPlayPressHintOutline, string>;

const pointerSize = "var(--how-to-play-hint-pointer)";
const halfPointerOutside = `calc(${pointerSize} * -0.5)`;

const pointerPlacements = {
  center: {
    left: "50%",
    top: "50%",
    transform: "translate(-50%, -50%)",
  },
  "fingertip-on-center": {
    left: "50%",
    top: "50%",
    transform: `translate(-${FINGERTIP.x * 100}%, -${FINGERTIP.y * 100}%)`,
  },
  "inside-corner": null,
  "outside-corner": null,
  "bottom-edge": {
    left: "50%",
    bottom: halfPointerOutside,
    transform: "translateX(-50%)",
  },
} as const satisfies Record<PlacedPointer, CSSProperties | null>;

const cornerOffsets = {
  "inside-corner": "calc(var(--how-to-play-hint-unit) * 0.06)",
  "outside-corner": halfPointerOutside,
} as const;

const cornerSides = {
  "bottom-right": ["bottom", "right"],
  "bottom-left": ["bottom", "left"],
  "top-right": ["top", "right"],
  "top-left": ["top", "left"],
} as const satisfies Record<
  HowToPlayPressHintCorner,
  readonly ["top" | "bottom", "left" | "right"]
>;

function getPointerPlacement(
  pointer: PlacedPointer,
  corner: HowToPlayPressHintCorner,
): CSSProperties {
  if (pointer !== "inside-corner" && pointer !== "outside-corner") {
    return pointerPlacements[pointer];
  }
  const [vertical, horizontal] = cornerSides[corner];
  const offset = cornerOffsets[pointer];
  return { [vertical]: offset, [horizontal]: offset };
}

const groundClassNames = {
  theme: {
    frame: "border-muted-foreground",
    pointer: "fill-background text-muted-foreground",
    pointerBacking: "fill-background text-background",
  },
  light: {
    frame: "border-black/70",
    pointer: "fill-white text-black/80",
    pointerBacking: "fill-white text-white",
  },
  dark: {
    frame: "border-white/90",
    pointer: "fill-white text-black/80",
    pointerBacking: "fill-white text-white",
  },
} as const satisfies Record<
  HowToPlayPressHintGround,
  { frame: string; pointer: string; pointerBacking: string }
>;

/** 指の形の下に敷く、塗りと同じ色の太い線の太さ。指の輪郭の線の間に下の地が抜けて見えないよう、指の内側を埋める。 */
const POINTER_BACKING_STROKE_WIDTH = 5;

const gestureIcons = {
  press: Pointer,
  "secondary-press": MouseRight,
} as const satisfies Record<HowToPlayPressHintGesture, typeof Pointer>;

export function HowToPlayPressHint({
  frame = "inside",
  outline = "rounded",
  pointer = "inside-corner",
  corner = "bottom-right",
  gesture = "press",
  ground = "theme",
  hoverPreview,
}: HowToPlayPressHintProps) {
  const Icon = gestureIcons[gesture];
  const tones = groundClassNames[ground];
  const rootStyle = {
    "--how-to-play-hint-unit": "var(--how-to-play-unit, 100cqmin)",
    ...(pointer === "none"
      ? {}
      : {
          "--how-to-play-hint-pointer": `clamp(${POINTER_MIN_PX}px, calc(var(--how-to-play-hint-unit) * ${pointerRatios[pointer]}), ${POINTER_MAX_PX}px)`,
        }),
  } as CSSProperties;
  const pointerStyle =
    pointer === "none"
      ? undefined
      : {
          width: pointerSize,
          height: pointerSize,
          ...getPointerPlacement(pointer, corner),
        };
  return (
    <span
      aria-hidden="true"
      data-how-to-play-press-hint=""
      // 手がかりは押しを通すので重ねたことを自分では受けない。押す物（手がかりの親）に重ねたことを、親の :hover で受ける。
      // 祖先の --how-to-play-unit がなければ押す物の短辺を単位とするため、自身をサイズコンテナにする。縁から出た指が隣の物に隠れない重なり順にする。
      className="group/how-to-play-press-hint pointer-events-none absolute inset-0 z-10 [container-type:size]"
    >
      <span className="absolute inset-0" style={rootStyle}>
        <span
          className={cn("absolute border border-dashed", tones.frame)}
          style={{
            inset: frameInsets[frame],
            borderRadius: outlineRadii[outline],
          }}
        />
        {hoverPreview === undefined ? null : (
          <span className="absolute inset-[10%] opacity-0 pointer-fine:group-[:hover>&]/how-to-play-press-hint:opacity-30">
            {hoverPreview}
          </span>
        )}
        {pointer === "none" ? null : (
          <>
            <Icon
              // 指の輪郭の間から盤面が透けると読みにくいため、下に地の色を敷く。
              className={cn(
                "absolute",
                tones.pointerBacking,
                hoverPreview !== undefined &&
                  "pointer-fine:group-[:hover>&]/how-to-play-press-hint:opacity-0",
              )}
              strokeWidth={POINTER_BACKING_STROKE_WIDTH}
              style={pointerStyle}
            />
            <Icon
              data-how-to-play-press-hint-pointer={pointer}
              className={cn(
                "absolute",
                tones.pointer,
                hoverPreview !== undefined &&
                  "pointer-fine:group-[:hover>&]/how-to-play-press-hint:opacity-0",
              )}
              style={pointerStyle}
            />
          </>
        )}
      </span>
    </span>
  );
}
