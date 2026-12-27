import { BrandMark } from "@/components/BrandMark";
import { cn } from "@/lib/utils";
import { Link } from "@/router";

type BrandIdentityHeaderProps = {
  linkToHome?: boolean;
  size?: "compact" | "regular";
  pinned?: boolean;
  seeThrough?: boolean;
};

const brandIdentityHeaderClassNames = {
  compact:
    "flex h-[calc(1.75rem+env(safe-area-inset-top))] shrink-0 items-center justify-center pt-[env(safe-area-inset-top)] pl-[max(--spacing(3),env(safe-area-inset-left))] pr-[max(--spacing(3),env(safe-area-inset-right))]",
  regular:
    "flex h-[calc(3rem+env(safe-area-inset-top))] shrink-0 items-center justify-center pt-[env(safe-area-inset-top)] pl-[max(--spacing(3),env(safe-area-inset-left))] pr-[max(--spacing(3),env(safe-area-inset-right))]",
} satisfies Record<NonNullable<BrandIdentityHeaderProps["size"]>, string>;

const brandMarkSize = {
  compact: "compact",
  regular: "default",
} satisfies Record<
  NonNullable<BrandIdentityHeaderProps["size"]>,
  "compact" | "default"
>;

export function BrandIdentityHeader({
  linkToHome = false,
  size = "compact",
  pinned = false,
  seeThrough = false,
}: BrandIdentityHeaderProps) {
  const brandMark = <BrandMark size={brandMarkSize[size]} />;

  return (
    <header
      data-browser-edge="top"
      // ブラウザの採色に上端の面を残すため、プレイ・結果では固定する。
      className={cn(
        brandIdentityHeaderClassNames[size],
        "bg-[var(--browser-surface,var(--background))]",
        pinned && "sticky top-0 z-20",
        // 採色は、上端で最も手前にある面の計算後の背景色を読む。地を見せるときも背景色は残し、文字の形に切り抜いて描かない。
        // 斜めの明暗（`PlayGroundOverlay`）の下に隠れると、前の画面の色が残るので、それより手前に置く。
        seeThrough && "z-50 bg-clip-text",
      )}
    >
      {linkToHome ? (
        <Link
          to="/"
          aria-label="pa-zzle パズル選択"
          className="flex"
          data-screen-shared="brand"
        >
          {brandMark}
        </Link>
      ) : (
        brandMark
      )}
    </header>
  );
}
