import { type ReactNode, useEffect, useState } from "react";

import { TabsContent } from "@/components/ui/tabs";

// フェードをまとまり間の最大の余白より高くし、空白だけが薄まって続きが見えないことを防ぐ。非表示時もアニメーションを保持するため display: none にしない。
const tabContentClassName =
  "@container isolate data-[state=inactive]:invisible data-[state=inactive]:absolute data-[state=inactive]:inset-x-0 data-[state=inactive]:top-0 data-[state=inactive]:h-0 data-[state=inactive]:overflow-hidden px-4 pt-6 pb-12 lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto lg:px-0 lg:pt-8 lg:[clip-path:inset(0)] lg:data-[content-below]:[mask-image:linear-gradient(to_bottom,black_calc(100%-6rem),transparent)]";

function useContentBelow(element: HTMLElement | null): boolean {
  const [contentBelow, setContentBelow] = useState(false);
  useEffect(() => {
    if (element === null) {
      return;
    }
    const scroller = element;
    function measure() {
      setContentBelow(
        scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1,
      );
    }
    measure();
    scroller.addEventListener("scroll", measure, { passive: true });
    const resizes =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    resizes?.observe(scroller);
    if (scroller.firstElementChild !== null) {
      resizes?.observe(scroller.firstElementChild);
    }
    return () => {
      scroller.removeEventListener("scroll", measure);
      resizes?.disconnect();
    };
  }, [element]);
  return contentBelow;
}

type HowToPlayTabContentProps = {
  value: string;
  children: ReactNode;
};

export function HowToPlayTabContent({
  value,
  children,
}: HowToPlayTabContentProps) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const contentBelow = useContentBelow(element);
  return (
    <TabsContent
      ref={setElement}
      value={value}
      forceMount
      data-content-below={contentBelow || undefined}
      className={tabContentClassName}
    >
      {children}
    </TabsContent>
  );
}
