import type { Make24Operator } from "@/games/make-24/puzzle/operator";
import {
  bluedSteel,
  steel,
  watchColors,
} from "@/games/make-24/ui/worlds/world-b/watch-colors";
import { getSheenPath } from "@/games/make-24/ui/worlds/world-b/watch-geometry";

const HEAD_RADIUS = 8;
const headSheen = getSheenPath(HEAD_RADIUS);
const bar = "M-4.7 -1.05H4.7V1.05H-4.7Z";
const post = "M-1.05 -4.7H1.05V4.7H-1.05Z";

function Slot({ operator }: { operator: Make24Operator }) {
  switch (operator) {
    case "add":
      return <path d={bar + post} />;
    case "subtract":
      return <path d={bar} />;
    case "multiply":
      return <path d={bar + post} transform="rotate(45)" />;
    case "divide":
      return (
        <>
          <path d={bar} />
          <circle cy="-3.8" r="1.4" />
          <circle cy="3.8" r="1.4" />
        </>
      );
  }
}

type WatchScrewProps = {
  operator: Make24Operator;
  /** `drawn`: まだ使えないので、製図の線だけ。 */
  state: "drawn" | "ready" | "chosen";
};

/** すり割りの形が記号になった、ねじの頭。 */
export function WatchScrew({ operator, state }: WatchScrewProps) {
  const metal = state === "chosen" ? bluedSteel : steel;
  return (
    <svg
      aria-hidden="true"
      viewBox="-8.5 -8.5 17 17"
      className="size-[17cqw] overflow-visible"
    >
      {state === "drawn" ? (
        <g fill="none" stroke={watchColors.draftLine} strokeWidth="0.35">
          <circle r={HEAD_RADIUS} />
          <g fill={watchColors.draftLine} stroke="none">
            <Slot operator={operator} />
          </g>
        </g>
      ) : (
        <>
          <circle
            cx={state === "chosen" ? 0.7 : 1.2}
            cy={state === "chosen" ? 1 : 1.7}
            r={HEAD_RADIUS}
            fill={watchColors.shadow}
          />
          <circle cx="0.35" cy="0.6" r={HEAD_RADIUS} fill={metal.side} />
          <circle r={HEAD_RADIUS} fill={metal.plate} />
          <path d={headSheen} fill={metal.plateSheen} />
          <g fill={metal.mark}>
            <Slot operator={operator} />
          </g>
        </>
      )}
    </svg>
  );
}
