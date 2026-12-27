import { useEffect, useRef } from "react";
import logoInlineSvg from "@/assets/brand/pa-zzle-logo-inline.svg?raw";
import logoStackedSvg from "@/assets/brand/pa-zzle-logo-stacked.svg?raw";

type BrandLogoProps = {
  size: "default" | "compact" | "title";
};

type BrandLogoArtwork = {
  svg: string;
  heightClassName: string;
};

// SVGは重心を中央に置く余白を含む（viewBoxの高さは2段組118.38、1行100.24）ため、シンボルの実高を基に表示高を換算する。
const brandLogoArtworks = {
  default: { svg: logoStackedSvg, heightClassName: "h-[22.34px]" },
  // 小さいヘッダーでは2段組の下段が潰れるため、1行の版に切り替える。
  compact: { svg: logoInlineSvg, heightClassName: "h-[11.03px]" },
  title: { svg: logoStackedSvg, heightClassName: "h-16 sm:h-20" },
} satisfies Record<BrandLogoProps["size"], BrandLogoArtwork>;

export function BrandLogo({ size }: BrandLogoProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const { svg, heightClassName } = brandLogoArtworks[size];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const parsedSvg = new DOMParser().parseFromString(
      svg,
      "image/svg+xml",
    ).documentElement;
    container.replaceChildren(document.importNode(parsedSvg, true));

    return () => container.replaceChildren();
  }, [svg]);

  return (
    <span
      ref={containerRef}
      className={`block shrink-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-auto ${heightClassName}`}
      aria-hidden="true"
    />
  );
}
