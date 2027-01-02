import { EllipsisVertical, Share } from "lucide-react";
import { useEffect } from "react";
import {
  type HomeScreenGuidePlatform,
  homeScreenGuide,
} from "@/features/settings/home-screen-guide";

type HomeScreenGuidePanelProps = {
  platform: HomeScreenGuidePlatform;
};

const guides = {
  iphone: {
    menuIcon: Share,
    steps: [
      "ブラウザの共有ボタンを押す（「…」の中にあることもあります）",
      "「ホーム画面に追加」を選ぶ",
      "「追加」を押す",
    ],
    fallbackBrowser: "Safari",
  },
  android: {
    menuIcon: EllipsisVertical,
    steps: [
      "ブラウザのメニューを開く",
      "「ホーム画面に追加」を選ぶ",
      "「インストール」か「追加」を押す",
    ],
    fallbackBrowser: "Chrome",
  },
} as const;

export function HomeScreenGuidePanel({ platform }: HomeScreenGuidePanelProps) {
  const { menuIcon: MenuIcon, steps, fallbackBrowser } = guides[platform];

  useEffect(() => homeScreenGuide.markSeen(), []);

  return (
    <div className="grid gap-6">
      <p className="text-pretty text-body">
        ホーム画面のアイコンから、全画面で遊べるようになります。
      </p>
      <ol className="grid gap-4">
        {steps.map((step, index) => (
          <li key={step} className="flex gap-3 text-body">
            <span className="w-4 shrink-0 text-center font-medium text-muted-foreground tabular-nums">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 text-pretty">{step}</span>
            {index === 0 && (
              <MenuIcon className="size-6 shrink-0" aria-hidden="true" />
            )}
          </li>
        ))}
      </ol>
      <p className="text-pretty text-supporting text-muted-foreground">
        「ホーム画面に追加」が出ないときは、{fallbackBrowser}
        で開き直してください。
      </p>
    </div>
  );
}
