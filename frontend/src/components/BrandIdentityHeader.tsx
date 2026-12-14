import { BrandMark } from "@/components/BrandMark";
import { Link } from "@/router";

type BrandIdentityHeaderProps = {
  linkToHome?: boolean;
  size?: "compact" | "regular";
  surface?: "brand" | "game";
  pinned?: boolean;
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
  surface = "brand",
  pinned = false,
}: BrandIdentityHeaderProps) {
  const brandMark = (
    <BrandMark
      size={brandMarkSize[size]}
      tone={surface === "brand" ? "inverse" : "default"}
    />
  );

  return (
    <header
      data-browser-surface={surface === "brand" ? "self" : undefined}
      // ブラウザの採色に上端の面を残すため、プレイ・結果では固定する。
      className={`${brandIdentityHeaderClassNames[size]} ${surface === "brand" ? "bg-brand-inverse" : "bg-[var(--browser-surface,var(--background))]"} ${pinned ? "sticky top-0 z-20" : ""}`}
    >
      {linkToHome ? (
        <Link to="/" aria-label="pa-zzle ホーム" className="flex">
          {brandMark}
        </Link>
      ) : (
        brandMark
      )}
    </header>
  );
}
