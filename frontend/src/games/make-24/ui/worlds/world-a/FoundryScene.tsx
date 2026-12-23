import { type Ref, useId } from "react";

import { BOARD_HEIGHT } from "@/games/make-24/ui/worlds/world-a/foundry-layout";
import { metalLayers } from "@/games/make-24/ui/worlds/world-a/heat-colors";
import {
  blockContours,
  channelsContours,
  DIGITS_FLOW_WIDTH,
  digitsContours,
  digitsFlows,
} from "@/games/make-24/ui/worlds/world-a/mold-shapes";
import { APPROACH_SCALE } from "@/games/make-24/ui/worlds/world-a/pour-painter";
import {
  GRAIN_TILE_PX,
  useSandGrain,
} from "@/games/make-24/ui/worlds/world-a/sand-grain";

type FoundrySceneProps = {
  ref: Ref<SVGSVGElement>;
  clearing: boolean;
};

const places = [0, 1, 2, 3];
const branches = [0, 1];
const runnerBands = [
  { name: "rim", width: 2.5, color: "#ef5a20" },
  { name: "core", width: 1.4, color: "#ffc9a4" },
];
const GRAIN_SIZE = (GRAIN_TILE_PX / 361) * 100;

/** 砂に彫られた型と湯道、その上の熱い塊。塊の輪郭と湯の流れは、外から描き込む。 */
export function FoundryScene({ ref, clearing }: FoundrySceneProps) {
  const id = useId();
  const grain = useSandGrain();
  const grit = `url(#${id}grit)`;
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      viewBox={`0 0 100 ${BOARD_HEIGHT}`}
    >
      <defs>
        <pattern
          id={`${id}grit`}
          width={GRAIN_SIZE}
          height={GRAIN_SIZE}
          patternUnits="userSpaceOnUse"
        >
          {grain && (
            <image href={grain} width={GRAIN_SIZE} height={GRAIN_SIZE} />
          )}
        </pattern>
        <pattern
          id={`${id}fine-grit`}
          width={GRAIN_SIZE / APPROACH_SCALE}
          height={GRAIN_SIZE / APPROACH_SCALE}
          patternUnits="userSpaceOnUse"
        >
          {grain && (
            <image
              href={grain}
              width={GRAIN_SIZE / APPROACH_SCALE}
              height={GRAIN_SIZE / APPROACH_SCALE}
            />
          )}
        </pattern>
        <clipPath id={`${id}core`}>
          <path d={digitsContours.core} />
        </clipPath>
        <clipPath id={`${id}digits`}>
          <path d={digitsContours.wall} />
        </clipPath>
        <clipPath id={`${id}channels`}>
          <path d={channelsContours.wall} />
        </clipPath>
        <mask
          id={`${id}flow`}
          maskUnits="userSpaceOnUse"
          x="20"
          y="-5"
          width="60"
          height="36"
        >
          <g
            fill="none"
            stroke="#fff"
            strokeWidth={DIGITS_FLOW_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {digitsFlows.map(({ path }, index) => (
              <path
                key={path}
                d={path}
                pathLength={1}
                data-pour="reveal"
                data-flow={index}
                visibility="hidden"
              />
            ))}
          </g>
        </mask>
      </defs>

      {["sandFar", "sandNear", "grit"].map((layer) => (
        <g key={layer}>
          {places.map((place) => (
            <path
              key={place}
              data-lump={place}
              data-layer={layer}
              fill={layer === "grit" ? grit : undefined}
            />
          ))}
        </g>
      ))}

      <g data-pour="channels">
        <path d={blockContours.shade} fill="#1a1411" />
        <path d={blockContours.crest} fill="#6d5a4e" />
        <path d={blockContours.face} fill="#51433b" />
        <path d={blockContours.face} fill={grit} />
        <path d={channelsContours.lip} fill="#443832" />
        <path d={channelsContours.wall} fill="#120d0c" />
        <g clipPath={`url(#${id}channels)`}>
          <path d={channelsContours.floor} fill="#1f1815" />
        </g>
      </g>

      {clearing &&
        runnerBands.map(({ name, width, color }) => (
          <g
            key={name}
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinejoin="round"
          >
            {branches.map((branch) => (
              <path
                key={branch}
                pathLength={1}
                data-pour="runner"
                data-branch={branch}
              />
            ))}
          </g>
        ))}

      <g data-pour="mold">
        {clearing && (
          <g data-pour="light" opacity="0">
            <path d={digitsContours.sandRim} data-pour="sandRim" />
            <path d={digitsContours.sandFar} data-pour="sandFar" />
            <path d={digitsContours.sandNear} data-pour="sandNear" />
            <path d={digitsContours.sandRim} fill={`url(#${id}fine-grit)`} />
          </g>
        )}
        <path d={digitsContours.lip} fill="#8d7768" data-pour="lip" />
        <path d={digitsContours.wall} fill="#060404" />
        <g clipPath={`url(#${id}digits)`}>
          <path d={digitsContours.floor} fill="#1c1411" />
        </g>
        {clearing && (
          <g mask={`url(#${id}flow)`}>
            {metalLayers.map((layer) => (
              <path key={layer} d={digitsContours[layer]} data-pour={layer} />
            ))}
            <g clipPath={`url(#${id}core)`}>
              <path
                data-pour="facet"
                fill="#eaa92e"
                opacity="0"
                d="M20 14.6C32 12.4 40 15.4 50 14C60 12.6 70 14.8 82 13.4V30H20Z"
              />
            </g>
            <g clipPath={`url(#${id}digits)`}>
              <path
                data-pour="glint"
                visibility="hidden"
                fill="#fff6d8"
                d="M0 30L12 -4H17L5 30ZM7.5 30L19.5 -4H21L9 30Z"
              />
            </g>
          </g>
        )}
      </g>

      {[...metalLayers, "scale"].map((layer) => (
        <g key={layer}>
          {places.map((place) => (
            <path
              key={place}
              data-lump={place}
              data-layer={layer}
              fill={layer === "scale" ? grit : undefined}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
