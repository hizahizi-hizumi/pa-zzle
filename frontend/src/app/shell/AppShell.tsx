import type { ReactNode } from "react";
import { BrowserTopSurface } from "@/app/shell/AppShell/BrowserTopSurface";
import { useBrowserSurface } from "@/app/shell/AppShell/use-browser-surface";
import { useAppBackgroundMusic } from "@/app/shell/app-background-music";
import { usePrepareAppDecisionSounds } from "@/components/app-decision-sound";
import { BrandIdentityHeader } from "@/components/BrandIdentityHeader";
import { BrowserBottomSurface } from "@/components/BrowserBottomSurface";

type AppShellProps = {
  children: ReactNode;
  contentLayout?: "contained" | "fill" | "viewport";
  screenShowsBrand?: boolean;
};

const mainClassNames = {
  contained: "mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 sm:py-8",
  fill: "flex w-full flex-1 flex-col",
  // アドレスバーの伸び縮みで見えている高さが変わっても収まるよう、動的なビューポートの高さからブランドの帯と下端の面の高さを引く。
  viewport:
    "flex h-[calc(100dvh-2.5rem-env(safe-area-inset-top))] w-full flex-col",
} satisfies Record<NonNullable<AppShellProps["contentLayout"]>, string>;

export function AppShell({
  children,
  contentLayout = "contained",
  screenShowsBrand = false,
}: AppShellProps) {
  usePrepareAppDecisionSounds();
  useAppBackgroundMusic();
  useBrowserSurface();

  const hasContentGround = contentLayout === "viewport";

  return (
    <div
      // Safari は操作バーの下に、固定した画面の後ろにあるこの壁を見せるので、覆う画面があればその色にする。
      data-browser-surface={hasContentGround ? undefined : "self"}
      className={`flex min-h-dvh flex-col font-ui ${hasContentGround ? "" : "bg-[var(--browser-surface-cover,var(--brand))] [--muted-foreground:var(--brand-muted-foreground)]"}`}
    >
      <BrowserTopSurface />
      {hasContentGround ? (
        <BrandIdentityHeader linkToHome showsBrand={!screenShowsBrand} />
      ) : (
        <BrandIdentityHeader linkToHome size="regular" />
      )}
      <div className="flex flex-1 flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <main className={mainClassNames[contentLayout]}>{children}</main>
      </div>
      <BrowserBottomSurface seeThrough={hasContentGround} />
    </div>
  );
}
