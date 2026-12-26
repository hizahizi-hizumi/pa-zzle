import {
  PLAY_RECESS_RIM_RATIO,
  playRecessDepths,
} from "@/components/play-recess-depths";

type PlayRecessFilterProps = {
  id: string;
  depth: keyof typeof playRecessDepths;
  /** 画面の1pxが、この図の座標でいくつに当たるか。 */
  unitsPerPixel: number;
  /** 右下の縁の外に光を出すか。隣とすき間なく並ぶ図形では出さない。 */
  rim?: boolean;
};

/** 四角でない図形を、`filter="url(#id)"` でへこませる。 */
export function PlayRecessFilter({
  id,
  depth,
  unitsPerPixel,
  rim = true,
}: PlayRecessFilterProps) {
  const { offset, blur, shade } = playRecessDepths[depth];
  const shadeOffset = offset * unitsPerPixel;
  const rimOffset = shadeOffset * PLAY_RECESS_RIM_RATIO;

  return (
    <filter
      id={id}
      x="-10%"
      y="-10%"
      width="120%"
      height="120%"
      colorInterpolationFilters="sRGB"
    >
      <feComponentTransfer in="SourceAlpha" result="outside">
        <feFuncA type="table" tableValues="1 0" />
      </feComponentTransfer>
      <feOffset in="outside" dx={shadeOffset} dy={shadeOffset} />
      <feGaussianBlur stdDeviation={blur * unitsPerPixel} />
      <feComposite in2="SourceAlpha" operator="in" result="shadeShape" />
      <feFlood
        className="[flood-color:color-mix(in_oklab,var(--play-line-color)_45%,black)]"
        floodOpacity={shade}
      />
      <feComposite in2="shadeShape" operator="in" result="shade" />
      <feOffset
        in="SourceAlpha"
        dx={rimOffset}
        dy={rimOffset}
        result="shifted"
      />
      <feFlood floodColor="white" floodOpacity={rim ? 0.6 : 0} />
      <feComposite in2="shifted" operator="in" />
      <feComposite in2="SourceAlpha" operator="out" result="rim" />
      <feMerge>
        <feMergeNode in="rim" />
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="shade" />
      </feMerge>
    </filter>
  );
}
