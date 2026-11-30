import { type ReactNode, useEffect, useState } from "react";

import { TabsContent } from "@/components/ui/tabs";

/**
 * タブの中身。広い画面では右の列で中身だけを送り、下にまだ見えていない中身がある間は、下端の 96px を地の色へ薄めて、
 * 続きがあると分かるようにする（最初の画面が面の下端でちょうど切れても、終わりに見えないようにする）。
 * 薄める高さは、中身の中のいちばん広い間（まとまりどうしの 64px）より高くし、どこで切れても薄めた所に中身がかかるようにする。
 */
const tabContentClassName =
  "@container isolate data-[state=inactive]:invisible data-[state=inactive]:absolute data-[state=inactive]:inset-x-0 data-[state=inactive]:top-0 data-[state=inactive]:h-0 data-[state=inactive]:overflow-hidden px-4 pt-6 pb-12 lg:col-start-2 lg:row-start-2 lg:min-h-0 lg:overflow-x-hidden lg:overflow-y-auto lg:px-0 lg:pt-8 lg:[clip-path:inset(0)] lg:data-[content-below]:[mask-image:linear-gradient(to_bottom,black_calc(100%-6rem),transparent)]";

/** 送る領域の下に、まだ見えていない中身があるか。送ったとき・領域か中身の大きさが変わったときに測り直す。 */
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
  /** 中身を見せるタブの値。 */
  value: string;
  children: ReactNode;
};

/** 1つのタブの中身。表示していない間も描いたまま保つ。 */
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
