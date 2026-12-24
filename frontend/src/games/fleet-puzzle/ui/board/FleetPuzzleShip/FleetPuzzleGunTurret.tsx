type FleetPuzzleGunTurretProps = {
  /** 船の左端のマスの中心から、砲塔の中心まで。 */
  position: number;
  facing: "bow" | "stern";
  scale?: number;
};

/** 真上から見た主砲。2本の砲身を舳先か艫へ向ける。 */
export function FleetPuzzleGunTurret({
  position,
  facing,
  scale = 1,
}: FleetPuzzleGunTurretProps) {
  const direction = facing === "bow" ? 1 : -1;
  return (
    <g
      data-ship-part="turret"
      transform={`translate(${position} 0) scale(${direction * scale} ${scale})`}
    >
      <path
        d="M-.28 -.064H-.05V-.056H-.28ZM-.28 .056H-.05V.064H-.28ZM.12 -.115H-.02L-.11 -.075V.075L-.02 .115H.12Z"
        className="fill-(--sea-gun) stroke-(--sea-gun)"
        strokeWidth={0.04}
        strokeLinejoin="round"
      />
      <rect
        x={0.005}
        y={-0.05}
        width={0.09}
        height={0.1}
        rx={0.02}
        className="fill-(--sea-gun-hatch)"
      />
    </g>
  );
}
