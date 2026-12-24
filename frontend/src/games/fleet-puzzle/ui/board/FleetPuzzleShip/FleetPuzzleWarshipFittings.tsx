import { FleetPuzzleGunTurret } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/FleetPuzzleGunTurret";
import { warshipFittings } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip/warship-fittings";
import { DECK_HALF_WIDTH } from "@/games/fleet-puzzle/ui/board/ship-hull";

type FleetPuzzleWarshipFittingsProps = {
  length: number;
};

/** 艦の種類が分かる、甲板の上の物。左端のマスの中心を原点に、舳先を左に向けて描く。端の砲塔は含まない。 */
export function FleetPuzzleWarshipFittings({
  length,
}: FleetPuzzleWarshipFittingsProps) {
  const fittings = warshipFittings[length];
  if (fittings === undefined) {
    return null;
  }
  const {
    deckSeams,
    turrets,
    deckhouse,
    secondaryGuns,
    bridge,
    funnels,
    aftTower,
  } = fittings;
  return (
    <g data-ship-part="fittings">
      {deckSeams.length > 0 && (
        <path
          d={deckSeams
            .map((x) => `M${x} ${-DECK_HALF_WIDTH}V${DECK_HALF_WIDTH}`)
            .join("")}
          className="stroke-(--sea-plank)"
          strokeWidth={0.03}
        />
      )}
      {turrets.map((turret) => (
        <FleetPuzzleGunTurret key={turret.position} {...turret} />
      ))}
      <rect
        x={deckhouse.from}
        y={-deckhouse.halfWidth}
        width={deckhouse.to - deckhouse.from}
        height={deckhouse.halfWidth * 2}
        rx={deckhouse.halfWidth / 2}
        className="fill-(--sea-superstructure)"
      />
      {secondaryGuns.length > 0 && (
        <path
          d={secondaryGuns.map((x) => `M${x} -.165h0M${x} .165h0`).join("")}
          className="stroke-(--sea-gun)"
          strokeWidth={0.08}
          strokeLinecap="round"
        />
      )}
      <g transform={`translate(${bridge.position} 0) scale(${bridge.scale})`}>
        <path
          d="M-.07 -.17H-.03A.03 .03 0 0 1 0 -.14V-.1H.11A.04 .04 0 0 1 .15 -.06V.06A.04 .04 0 0 1 .11 .1H0V.14A.03 .03 0 0 1 -.03 .17H-.07A.03 .03 0 0 1 -.1 .14V-.14A.03 .03 0 0 1 -.07 -.17Z"
          className="fill-(--sea-tower)"
        />
        <circle cx={0.06} r={0.045} className="fill-(--sea-gun)" />
      </g>
      {funnels.map((x) => (
        <rect
          key={x}
          x={x - 0.0825}
          y={-0.0875}
          width={0.165}
          height={0.175}
          rx={0.07}
          className="fill-(--sea-funnel) stroke-(--sea-tower)"
          strokeWidth={0.045}
        />
      ))}
      {aftTower !== undefined && (
        <rect
          x={aftTower - 0.12}
          y={-0.075}
          width={0.24}
          height={0.15}
          rx={0.05}
          className="fill-(--sea-tower)"
        />
      )}
    </g>
  );
}
