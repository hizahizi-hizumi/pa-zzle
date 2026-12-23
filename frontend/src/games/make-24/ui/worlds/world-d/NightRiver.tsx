import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";
import {
  createDigitDots,
  drawFirework,
  type FireworkScene,
  getBurst,
} from "@/games/make-24/ui/worlds/world-d/firework";
import {
  clearTimes,
  palette,
  TUBE_MARK,
} from "@/games/make-24/ui/worlds/world-d/scene";
import { useLookUp } from "@/games/make-24/ui/worlds/world-d/use-look-up";

/** 対岸の灯り。画面の幅に対する位置（%）と、川面の映りの長さ。 */
const lamps = [
  { x: 3, reach: 0.5 },
  { x: 8.5, reach: 0.3 },
  { x: 11, reach: 0.62 },
  { x: 19.5, reach: 0.42 },
  { x: 26, reach: 0.3 },
  { x: 74.5, reach: 0.55 },
  { x: 77, reach: 0.34 },
  { x: 86, reach: 0.46 },
  { x: 95, reach: 0.6 },
] as const;

const skyStars = [
  [8, -38],
  [21, -30],
  [37, -42],
  [58, -35],
  [71, -44],
  [88, -32],
  [94, -12],
  [14, -14],
  [31, -6],
  [66, -16],
] as const;

function useScene(ref: React.RefObject<HTMLDivElement | null>) {
  const [scene, setScene] = useState<FireworkScene | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const mark = document.querySelector(`[${TUBE_MARK}]`);
      if (!mark) {
        return;
      }
      const area = element.getBoundingClientRect();
      const tube = mark.getBoundingClientRect();
      const benchY = tube.bottom - area.top;
      setScene({
        width: area.width,
        height: area.height,
        mouthX: tube.left + tube.width / 2 - area.left,
        mouthY: tube.top - area.top,
        benchY,
        horizonY: benchY - tube.height * 0.52,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const mark = document.querySelector(`[${TUBE_MARK}]`);
    if (mark) {
      observer.observe(mark);
    }
    return () => observer.disconnect();
  }, [ref]);
  return scene;
}

export function NightRiver({
  clearing,
  finished,
  reducedMotion,
}: Make24WorldProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const expressionRef = useRef<HTMLDivElement>(null);
  const clearStartedAtRef = useRef<number | null>(null);
  const scene = useScene(rootRef);
  const sceneReady = scene !== null;
  const viewRef = useRef<HTMLDivElement>(null);
  const benchRef = useRef<HTMLDivElement>(null);
  useLookUp(viewRef, clearing, reducedMotion, sceneReady);
  useLookUp(benchRef, clearing, reducedMotion, sceneReady);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!clearing) {
      clearStartedAtRef.current = null;
    }
    if (!clearing || !scene || !canvas || !context) {
      return;
    }
    const ratio = Math.min(2, window.devicePixelRatio);
    canvas.width = scene.width * ratio;
    canvas.height = scene.height * ratio;
    const digits = createDigitDots(
      getBurst(scene),
      getComputedStyle(canvas).fontFamily,
    );
    const drawAt = (time: number) => {
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, scene.width, scene.height);
      drawFirework(context, scene, digits, time);
    };
    if (reducedMotion) {
      drawAt(clearTimes.burst + 900);
      return;
    }
    // 画面の大きさが変わって描き直しても、花火を初めから流し直さない。
    clearStartedAtRef.current ??= performance.now();
    const startedAt = clearStartedAtRef.current;
    let frame = requestAnimationFrame(function draw() {
      drawAt(performance.now() - startedAt);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [clearing, reducedMotion, scene]);

  useLayoutEffect(() => {
    if (!clearing || reducedMotion || !sceneReady) {
      return;
    }
    const appear = expressionRef.current?.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.87 }, { opacity: 1 }],
      { duration: clearTimes.burst + 400 },
    );
    return () => appear?.cancel();
  }, [clearing, reducedMotion, sceneReady]);

  const burst = scene && getBurst(scene);
  const expressionText = finished?.card.expressionText;

  return (
    <div ref={rootRef} aria-hidden="true" className="absolute inset-0">
      {scene && (
        <div ref={viewRef} className="absolute inset-0">
          <div
            className="absolute inset-x-0"
            style={{
              top: "-50dvh",
              height: `calc(50dvh + ${scene.horizonY}px)`,
              backgroundImage: `linear-gradient(${palette.sky} 53dvh, ${palette.skyLow})`,
            }}
          />
          {skyStars.map(([x, y]) => (
            <div
              key={x}
              className="absolute size-[2px] bg-[#8fa3c8]"
              style={{ left: `${x}%`, top: `${y}dvh` }}
            />
          ))}
          <div
            className="absolute inset-x-0"
            style={{
              top: scene.horizonY,
              height: scene.benchY - scene.horizonY,
              backgroundImage: `linear-gradient(${palette.skyLow}, ${palette.river} 55%)`,
            }}
          >
            {[0.24, 0.46, 0.62, 0.8].map((top, index) => (
              <div
                key={top}
                className="absolute h-[1.5px]"
                style={{
                  top: `${top * 100}%`,
                  left: `${[4, 0, 12, 2][index]}%`,
                  right: `${[0, 9, 0, 14][index]}%`,
                  backgroundImage: `repeating-linear-gradient(90deg, ${palette.riverLine} 0 34px, transparent 34px 71px)`,
                }}
              />
            ))}
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 400 40"
            preserveAspectRatio="none"
            className="absolute inset-x-0 w-full"
            style={{ top: scene.horizonY - 26, height: 28 }}
          >
            <path
              d="M0 14C30 4 62 8 92 20C120 30 150 26 184 28C230 30 262 24 296 14C330 4 366 6 400 18V40H0Z"
              fill={palette.hill}
            />
          </svg>
          {lamps.map((lamp) => (
            <div
              key={lamp.x}
              className="absolute w-[3px]"
              style={{ left: `${lamp.x}%`, top: scene.horizonY - 7 }}
            >
              <div
                className="h-[4px] w-full"
                style={{ backgroundColor: palette.lamp }}
              />
              <div
                className="mt-[6px] w-full opacity-55"
                style={{
                  height: (scene.benchY - scene.horizonY) * lamp.reach,
                  backgroundImage: `repeating-linear-gradient(${palette.lamp} 0 2px, transparent 2px 6px)`,
                }}
              />
            </div>
          ))}
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full"
        style={{
          maskImage: "linear-gradient(rgb(0 0 0 / 0.08) 92px, black 150px)",
        }}
      />
      {scene && (
        <div ref={benchRef} className="absolute inset-0">
          <Bench top={scene.benchY} />
        </div>
      )}
      {clearing && burst && expressionText && (
        <div
          className="absolute inset-x-0 flex justify-center whitespace-nowrap font-bold leading-none"
          ref={expressionRef}
          style={{
            top: burst.y + burst.radius * 0.28,
            color: "#fff0cf",
            fontSize: Math.min(
              burst.radius * 0.155,
              (burst.radius * 1.5) / (expressionText.length * 0.58),
            ),
          }}
        >
          {expressionText}
        </div>
      )}
    </div>
  );
}

function Bench({ top }: { top: number }) {
  return (
    <div
      className="absolute inset-x-0 bottom-0"
      style={{
        top,
        backgroundImage: `linear-gradient(${palette.benchFar}, ${palette.bench} 45%)`,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-[5px]"
        style={{ backgroundColor: "#7a5a43" }}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 400 460"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        fill="none"
        stroke={palette.benchDark}
      >
        <path d="M0 158H400M0 322H400" strokeWidth="2.5" />
        <path
          opacity="0.45"
          strokeWidth="1.2"
          d="M0 44C90 38 150 56 260 48S360 40 400 46M0 96C120 104 210 88 400 98M0 206C60 200 130 216 220 208S350 200 400 210M0 262C150 270 250 252 400 264M0 372C100 364 200 382 400 370M0 420C140 428 260 412 400 424"
        />
      </svg>
    </div>
  );
}
