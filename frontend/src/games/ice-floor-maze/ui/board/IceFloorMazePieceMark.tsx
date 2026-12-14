import { iceFloorMazeTone } from "@/games/ice-floor-maze/ui/ice-floor-maze-tone";

/** 石の上の面。真円にせず少し横長にして、滑っている間の回転が見えるようにする。 */
const STONE = { rx: 0.33, ry: 0.29 } as const;
/** 右下の氷へ落とす影。岩場より低いので、短い。 */
const STONE_SHADOW = 0.06;

export function IceFloorMazePieceMark() {
  const palette = iceFloorMazeTone;

  return (
    <>
      <circle
        cx={STONE_SHADOW}
        cy={STONE_SHADOW}
        r={STONE.rx}
        fill={palette.shadow}
      />
      <circle r={STONE.rx} fill={palette.pieceShade} />
      {/* 回転するのは石の上の面だけで、影と暗い輪は静止させる。 */}
      <g
        data-piece-spin=""
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
      >
        <ellipse rx={STONE.rx} ry={STONE.ry} fill={palette.piece} />
        <path
          d="M-0.2 -0.06A0.22 0.2 0 0 1 -0.05 -0.18"
          fill="none"
          stroke={palette.pieceLight}
          strokeWidth={0.045}
          strokeLinecap="round"
        />
      </g>
    </>
  );
}
