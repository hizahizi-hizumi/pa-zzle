import { type ReactNode, useState } from "react";
import {
  type CoverMotion,
  getClue,
  getCoverMotion,
  isExactClue,
  type SceneBeam,
  type SceneCell,
  type SceneModel,
} from "@/games/light-up/ui/world-trials/scene-model";
import { cn } from "@/lib/utils";

/** 知らせは、印へ進む途中で電球を通るときにちらつかないよう、出すときだけ待つ。 */
export const noticeDelayClassName =
  "transition-[fill,opacity] delay-[240ms] duration-0";

/** 照らされていないマスの覆い。照らされると、光の来た向きから引いていく。 */
function SceneCover({
  model,
  cell,
  fill,
  opacity,
}: {
  model: SceneModel;
  cell: SceneCell;
  fill: string;
  opacity: number;
}) {
  const lit = cell.view.lit;
  const [wasLit, setWasLit] = useState(lit);
  const [motion, setMotion] = useState<CoverMotion | null>(null);
  if (lit !== wasLit) {
    setWasLit(lit);
    setMotion(lit ? getCoverMotion(model, cell) : null);
  }
  return (
    <rect
      x={cell.x - 0.5}
      y={cell.y - 0.5}
      width={101}
      height={101}
      fill={fill}
      opacity={opacity}
      className={cn(
        "[transform-box:fill-box] motion-reduce:transition-none",
        motion && "transition-transform duration-[60ms] ease-linear",
      )}
      style={{
        transform: lit ? `scale${motion?.axis ?? "X"}(0)` : undefined,
        transformOrigin: motion?.origin,
        transitionDelay: motion ? `${motion.delay}ms` : undefined,
      }}
    />
  );
}

export function SceneCovers({
  model,
  fill,
  opacity = 1,
}: {
  model: SceneModel;
  fill: string;
  opacity?: number;
}) {
  return model.white.map((cell) => (
    <SceneCover
      key={cell.index}
      model={model}
      cell={cell}
      fill={fill}
      opacity={opacity}
    />
  ));
}

/** 黒いマスの下に敷く、照らされていない地。置く物の形のすき間から照らした色が見えないようにする。 */
export function SceneBlackBase({
  model,
  fill,
}: {
  model: SceneModel;
  fill: string;
}) {
  return model.black.map(({ index, x, y }) => (
    <rect
      key={index}
      x={x - 0.5}
      y={y - 0.5}
      width={101}
      height={101}
      fill={fill}
    />
  ));
}

/** つながった黒いマスの中の、マスの境目。数字がどのマスのものかを読めるようにする。 */
export function SceneBlobSeams({
  model,
  stroke,
  inset,
  width = 4,
}: {
  model: SceneModel;
  stroke: string;
  inset: number;
  width?: number;
}) {
  const has = new Set(model.black.map(({ row, column }) => `${row}:${column}`));
  return (
    <path
      d={model.black
        .map(({ row, column, x, y }) =>
          [
            has.has(`${row}:${column + 1}`)
              ? `M${x + 100} ${y + inset}V${y + 100 - inset}`
              : "",
            has.has(`${row + 1}:${column}`)
              ? `M${x + inset} ${y + 100}H${x + 100 - inset}`
              : "",
          ].join(""),
        )
        .join("")}
      stroke={stroke}
      strokeWidth={width}
      fill="none"
    />
  );
}

export function SceneGrid({
  model,
  stroke,
  width = 2,
}: {
  model: SceneModel;
  stroke: string;
  width?: number;
}) {
  const lines = Array.from({ length: model.size - 1 }, (_, i) => (i + 1) * 100);
  return (
    <path
      d={lines
        .map((p) => `M${p} 0V${model.extent}M0 ${p}H${model.extent}`)
        .join("")}
      stroke={stroke}
      strokeWidth={width}
      fill="none"
    />
  );
}

/** 隣り合う黒いマスを1つの塊につなげた面。 */
export function SceneBlob({
  model,
  inset,
  radius,
  fill,
  dy = 0,
}: {
  model: SceneModel;
  inset: number;
  radius: number;
  fill: string;
  dy?: number;
}) {
  const has = new Set(model.black.map(({ row, column }) => `${row}:${column}`));
  const side = 100 - inset * 2;
  return (
    <g fill={fill} transform={dy ? `translate(0 ${dy})` : undefined}>
      {model.black.map(({ row, column, x, y, index }) => {
        const right = has.has(`${row}:${column + 1}`);
        const below = has.has(`${row + 1}:${column}`);
        const diagonal = has.has(`${row + 1}:${column + 1}`);
        return (
          <g key={index}>
            <rect
              x={x + inset}
              y={y + inset}
              width={side}
              height={side}
              rx={radius}
            />
            {right && (
              <rect x={x + 50} y={y + inset} width={100} height={side} />
            )}
            {below && (
              <rect x={x + inset} y={y + 50} width={side} height={100} />
            )}
            {right && below && diagonal && (
              <rect x={x + 50} y={y + 50} width={100} height={100} />
            )}
          </g>
        );
      })}
    </g>
  );
}

export function SceneClues({
  model,
  fill,
  over,
  fontFamily,
  fontSize = 58,
  dy = 0,
}: {
  model: SceneModel;
  fill: string;
  over: string;
  fontFamily?: string;
  fontSize?: number;
  dy?: number;
}) {
  return model.black.map((cell) => {
    const clue = getClue(cell);
    return clue === null ? null : (
      <text
        key={cell.index}
        x={cell.x + 50}
        y={cell.y + 50 + dy}
        dy="0.36em"
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight={700}
        fontFamily={fontFamily}
        fill={cell.view.clueState === "over" ? over : fill}
        opacity={isExactClue(cell) ? 0.45 : 1}
        className={cn(
          (cell.view.clueState === "over" || isExactClue(cell)) &&
            noticeDelayClassName,
        )}
      >
        {clue}
      </text>
    );
  });
}

export function SceneMarks({
  model,
  render,
}: {
  model: SceneModel;
  render: (cell: SceneCell) => ReactNode;
}) {
  if (model.complete) {
    return null;
  }
  return model.white
    .filter(({ view }) => view.placement === "mark")
    .map((cell) => (
      <g key={cell.index} transform={`translate(${cell.x} ${cell.y})`}>
        {render(cell)}
      </g>
    ));
}

/** 置いた物。置いた瞬間だけ、その場で大きくなって現れる。 */
export function ScenePieces({
  model,
  render,
}: {
  model: SceneModel;
  render: (conflicting: boolean, cell: SceneCell) => ReactNode;
}) {
  return model.bulbs.map((cell) => (
    <g key={cell.index} transform={`translate(${cell.x} ${cell.y})`}>
      <g
        className={cn(
          "origin-center [transform-box:fill-box]",
          cell.index === model.freshIndex &&
            "zoom-in-50 animate-in duration-150 motion-reduce:animate-none",
        )}
      >
        {render(false, cell)}
        <g
          opacity={cell.view.conflicting ? 1 : 0}
          className={cn(cell.view.conflicting && noticeDelayClassName)}
        >
          {render(true, cell)}
        </g>
      </g>
    </g>
  ));
}

/** 光源から届く先まで、四方へ伸びる形。 */
export function SceneBeams({
  model,
  render,
}: {
  model: SceneModel;
  render: (beam: SceneBeam, cell: SceneCell) => ReactNode;
}) {
  return model.bulbs.map((cell) => (
    <g
      key={cell.index}
      className={cn(
        cell.index === model.freshIndex &&
          "zoom-in-0 animate-in duration-300 ease-out motion-reduce:animate-none",
      )}
      style={{ transformOrigin: `${cell.beam.x}px ${cell.beam.y}px` }}
    >
      {render(cell.beam, cell)}
    </g>
  ));
}
