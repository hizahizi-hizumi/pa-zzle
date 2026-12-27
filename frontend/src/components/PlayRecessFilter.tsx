import { playRecessDepths } from "@/components/play-recess-depths";

type PlayRecessFilterProps = {
  id: string;
  depth: keyof typeof playRecessDepths;
  /** 画面の1pxが、この図の座標でいくつに当たるか。 */
  unitsPerPixel: number;
};

/** 四角でない図形を、`filter="url(#id)"` でへこませる。 */
export function PlayRecessFilter({
  id,
  depth,
  unitsPerPixel,
}: PlayRecessFilterProps) {
  const { offset, blur, shade } = playRecessDepths[depth];
  const shadeOffset = offset * unitsPerPixel;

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
      <feMerge>
        <feMergeNode in="SourceGraphic" />
        <feMergeNode in="shade" />
      </feMerge>
    </filter>
  );
}
