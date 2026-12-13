import { tsumeShogiPieceGlyphPaths } from "@/games/tsume-shogi/ui/board/piece-glyph-paths";
import {
  TSUME_SHOGI_PIECE_SIDE_DEPTH,
  tsumeShogiPieceShapes,
} from "@/games/tsume-shogi/ui/board/piece-shape";
import {
  selectTsugeFace,
  useTsumeShogiPieceDefIds,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceDefs";
import {
  centeredSquareViewBox,
  getPieceGlyphLayout,
  glyphSizeClassNames,
  pieceMotionAttribute,
  promotedTypes,
  type TsumeShogiPieceGlyphProps,
} from "@/games/tsume-shogi/ui/board/TsumeShogiPieceGlyph/piece-glyph-frame";
import { tsumeShogiToneClassNames as tone } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

/**
 * 置いた駒の影。駒の厚み（約 8mm）の分だけ右下へ伸ばし、縁のすぐ下は濃く、先へ向かって淡くする。
 * 影が短いと駒が紙の札に見える。ぼかしのフィルタを駒ごとに掛けず、少しずつずらして重ねた半透明の形で
 * 柔らかく見せる（0.1mm と不透明度）。
 */
const restingShadows = [
  { x: 3, y: 3, opacity: 0.34 },
  { x: 7, y: 7, opacity: 0.2 },
  { x: 12, y: 12, opacity: 0.11 },
  { x: 18, y: 17, opacity: 0.06 },
] as const;
const liftedPose = "translate(0px, -23px) scale(1.08)";
const restingPose = "translate(0px, 0px) scale(1)";
const liftTransition =
  "duration-(--duration-normal) ease-(--ease-standard) motion-reduce:transition-none";
const liftedShadows = [
  { kind: "ambient", x: 20, y: 46, opacity: 0.26 },
  { kind: "core", x: 9, y: 20, opacity: 0.3 },
] as const;
/**
 * 彫りの深さの見え方（0.1mm、画面の右下向き）。溝の左上の壁の陰の幅と、溝の右下の縁が光を受ける幅。
 * 3倍の画面で 1 画素ほど。
 */
const grooveWallShade = { x: 2.8, y: 3.6 } as const;
const grooveRimLight = { x: 2.2, y: 2.8 } as const;
const GROOVE_RIM_LIGHT_OPACITY = 0.6;
/**
 * 字の線に足す太さ（0.1mm）。明朝の横線は細く、盤の大きさでは途切れて見えるので、溝と縁を外へ同じ幅だけ広げる。
 */
const GLYPH_STROKE_GAIN = 2;

export function DetailedPieceGlyph({
  type,
  side,
  size,
  lifted = false,
  grainSeed,
}: TsumeShogiPieceGlyphProps) {
  const ids = useTsumeShogiPieceDefIds();
  const { outline, face, solid, bodyTransform, glyphTransform } =
    getPieceGlyphLayout(tsumeShogiPieceShapes[type], side);
  const promoted = promotedTypes.has(type);
  // 側面の分だけ駒が下へ伸びるので、面と側面を合わせた姿を升の中央に置く。
  const centering = `translate(0 ${-TSUME_SHOGI_PIECE_SIDE_DEPTH[side] / 2})`;
  // 字は玉方で 180° 回るので、画面の右下へのずれは字の座標で逆向きになる。
  const towardLowerRight = side === "defender" ? -1 : 1;

  return (
    <svg
      viewBox={centeredSquareViewBox}
      aria-hidden="true"
      className={cn(
        "pointer-events-none shrink-0 overflow-visible",
        glyphSizeClassNames[size],
      )}
    >
      <g {...{ [pieceMotionAttribute]: "" }}>
        <g
          className={cn("transition-transform", liftTransition)}
          style={{ transform: lifted ? liftedPose : restingPose }}
        >
          <g transform={`${bodyTransform} ${centering}`}>
            <g
              className={cn("transition-opacity", liftTransition)}
              opacity={lifted ? 0 : 1}
            >
              {restingShadows.map((shadow) => (
                <path
                  key={`${shadow.x}-${shadow.y}`}
                  d={solid}
                  transform={`translate(${shadow.x} ${shadow.y})`}
                  opacity={shadow.opacity}
                  className={tone.pieceShadow}
                />
              ))}
            </g>
            <g
              className={cn("transition-opacity", liftTransition)}
              opacity={lifted ? 1 : 0}
            >
              {liftedShadows.map((shadow) => (
                <path
                  key={shadow.kind}
                  d={solid}
                  transform={`translate(${shadow.x} ${shadow.y})`}
                  opacity={shadow.opacity}
                  filter={
                    ids
                      ? `url(#${ids.liftedShadowBlurs[shadow.kind]})`
                      : undefined
                  }
                  className={tone.pieceShadow}
                />
              ))}
            </g>
            <path
              d={solid}
              strokeWidth={2}
              strokeLinejoin="round"
              className={cn(tone.pieceSide, tone.pieceSideEdge)}
            />
            {ids && <path d={solid} fill={`url(#${ids.side})`} />}
            <path d={outline} className={tone.pieceFace} />
            {ids ? (
              <>
                <path
                  d={outline}
                  fill={`url(#${selectTsugeFace(ids, grainSeed ?? `${side}-${type}`)})`}
                />
                <path d={outline} fill={`url(#${ids.shade})`} />
                <path
                  d={`${outline}${face}`}
                  fillRule="evenodd"
                  fill={`url(#${ids.chamfer})`}
                />
                <path d={outline} fill={`url(#${ids.specular})`} />
                <g transform={glyphTransform}>
                  <use
                    href={`#${ids.glyphs[type]}`}
                    transform={`translate(${towardLowerRight * grooveRimLight.x} ${towardLowerRight * grooveRimLight.y})`}
                    strokeWidth={GLYPH_STROKE_GAIN}
                    strokeLinejoin="round"
                    opacity={GROOVE_RIM_LIGHT_OPACITY}
                    className={tone.glyphRim}
                  />
                  <use
                    href={`#${ids.glyphs[type]}`}
                    strokeWidth={GLYPH_STROKE_GAIN}
                    strokeLinejoin="round"
                    className={promoted ? tone.vermilionGroove : tone.inkGroove}
                  />
                  <g clipPath={`url(#${ids.glyphClips[type]})`}>
                    <use
                      href={`#${ids.glyphs[type]}`}
                      transform={`translate(${towardLowerRight * grooveWallShade.x} ${towardLowerRight * grooveWallShade.y})`}
                      fill={`url(#${promoted ? ids.vermilion : ids.ink})`}
                    />
                  </g>
                </g>
              </>
            ) : (
              <path
                d={tsumeShogiPieceGlyphPaths[type]}
                transform={glyphTransform}
                className={promoted ? tone.vermilionFlat : tone.inkFlat}
              />
            )}
          </g>
        </g>
      </g>
    </svg>
  );
}
