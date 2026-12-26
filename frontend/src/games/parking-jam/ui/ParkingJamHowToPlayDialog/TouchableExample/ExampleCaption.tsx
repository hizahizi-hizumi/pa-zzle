import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import type { ParkingJamDirection } from "@/games/parking-jam/puzzle/board";
import type { ParkingJamExampleCaption } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/example-board";
import type { ParkingJamHowToPlayBlocker } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-boards";

type ExampleCaptionProps = {
  caption: ParkingJamExampleCaption;
  taughtBlocker?: ParkingJamHowToPlayBlocker;
};

const markLabels: HowToPlayVerdictLabels = {
  allowed: "出られる",
  disallowed: "出られない",
};

const directionNames = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<ParkingJamDirection, string>;

/** 出庫後の盤面では同じ手が通るとは限らないので、試した手の結果は過去形にする。 */
function getAttemptLabels(
  direction: ParkingJamDirection,
): HowToPlayVerdictLabels {
  const name = directionNames[direction];
  return { allowed: `${name}へ出られた`, disallowed: `${name}へ出られない` };
}

/** チュートリアルと同じ言い方で、盤面下に収まる短さにする。 */
const blockerNames = {
  wall: "進む先に出口がない",
  "fixed-area": "植え込みがある",
  vehicle: "ほかの車がある",
} as const satisfies Record<ParkingJamHowToPlayBlocker, string>;

function describeBlockers(
  blockers: readonly ParkingJamHowToPlayBlocker[],
): string | undefined {
  if (blockers.includes("fixed-area") && blockers.includes("vehicle")) {
    return "植え込みとほかの車がある";
  }
  const [blocker] = blockers;
  return blocker === undefined ? undefined : blockerNames[blocker];
}

function splitReasons(
  blockers: readonly ParkingJamHowToPlayBlocker[],
  taughtBlocker: ParkingJamHowToPlayBlocker | undefined,
): { reason?: string; ruleReason?: string } {
  const onlyTaught =
    taughtBlocker !== undefined &&
    blockers.length > 0 &&
    blockers.every((blocker) => blocker === taughtBlocker);
  const text = describeBlockers(blockers);
  return onlyTaught ? { ruleReason: text } : { reason: text };
}

/** 言葉を入れ替えても周りが動かないようにする。 */
export function ExampleCaption({
  caption,
  taughtBlocker,
}: ExampleCaptionProps) {
  const attempt =
    caption.kind === "exited" || caption.kind === "blocked" ? caption : null;
  const reasons =
    caption.kind === "blocked"
      ? splitReasons(caption.blockers, taughtBlocker)
      : {};
  return (
    <HowToPlayCaptionLayers
      layers={[
        {
          id: "legend",
          shown: caption.kind === "legend",
          content: (
            <HowToPlayMarkLegend
              labels={markLabels}
              shownMarks={
                caption.kind === "legend"
                  ? caption
                  : { allowed: true, disallowed: true }
              }
            />
          ),
        },
        {
          id: "attempt",
          shown: attempt !== null,
          content: (
            <HowToPlayVerdict
              verdict={caption.kind === "blocked" ? "disallowed" : "allowed"}
              labels={getAttemptLabels(attempt?.direction ?? "right")}
              reason={reasons.reason}
              ruleReason={reasons.ruleReason}
            />
          ),
        },
      ]}
    />
  );
}
