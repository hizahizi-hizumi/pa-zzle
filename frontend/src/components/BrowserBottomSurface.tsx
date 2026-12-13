type BrowserBottomSurfaceProps = {
  surface?: "page" | "game" | "brand";
};

const surfaceClassNames = {
  page: "bg-background",
  game: "bg-[var(--browser-surface-bottom,var(--browser-surface,var(--background)))]",
  brand: "bg-brand-inverse",
} satisfies Record<NonNullable<BrowserBottomSurfaceProps["surface"]>, string>;

export function BrowserBottomSurface({
  surface = "page",
}: BrowserBottomSurfaceProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none sticky bottom-0 z-20 h-3 shrink-0 ${surfaceClassNames[surface]}`}
    />
  );
}
