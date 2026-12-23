import { Smartphone } from "lucide-react";
import { useEffect, useRef } from "react";

// 横向きにする前から続くドラッグをゲームが後始末できるよう、離す操作は止めない。
const operationTypes = ["pointerdown", "click", "keydown"] as const;

export function PortraitNotice() {
  const noticeRef = useRef<HTMLDivElement>(null);

  // 覆うだけでは、画面全体で受けている操作（ダイアログの外側を押して閉じるなど）が下の画面に届く。
  useEffect(() => {
    function blockWhileShown(event: Event) {
      if (noticeRef.current?.getClientRects().length) {
        event.stopImmediatePropagation();
      }
    }

    for (const type of operationTypes) {
      window.addEventListener(type, blockWhileShown, true);
    }
    return () => {
      for (const type of operationTypes) {
        window.removeEventListener(type, blockWhileShown, true);
      }
    };
  }, []);

  return (
    <div
      ref={noticeRef}
      className="pointer-events-auto fixed inset-0 z-(--layer-portrait-notice) hidden touch-none flex-col items-center justify-center gap-4 bg-background font-ui text-foreground sideways-phone:flex"
    >
      <Smartphone aria-hidden="true" className="size-12" />
      <p className="text-heading">縦にして遊んでください</p>
    </div>
  );
}
