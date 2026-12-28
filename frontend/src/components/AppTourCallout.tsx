import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PhrasedText } from "@/components/PhrasedText";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverArrow,
  PopoverContent,
} from "@/components/ui/popover";

type AppTourCalloutProps = {
  message: string;
  findTarget: () => Element | null;
  /** 「閉じる」のほか、吹き出しの外を押したときにも呼ぶ。 */
  onClose: () => void;
};

type TargetArea = { left: number; top: number; width: number; height: number };

const TARGET_MARGIN_PX = 6;

/** メニュー・別の画面・画面の行き来の動きが重なっている間と、送って見えなくなった間は false。 */
function isInFront(target: Element): boolean {
  // jsdom には無い。
  if (typeof document.elementFromPoint !== "function") return true;
  const { left, top, width, height } = target.getBoundingClientRect();
  const front = document.elementFromPoint(left + width / 2, top + height / 2);
  // アイコンは押す操作を受けないので、アイコンを示すときは、それを載せたボタンが前に出ているかを見る。
  return (target.closest("button") ?? target).contains(front);
}

function measureShownTarget(target: Element | null): TargetArea | null {
  if (target === null || !isInFront(target)) return null;
  const { left, top, width, height } = target.getBoundingClientRect();
  return { left, top, width, height };
}

function isSameArea(a: TargetArea | null, b: TargetArea | null): boolean {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.left === b.left &&
      a.top === b.top &&
      a.width === b.width &&
      a.height === b.height)
  );
}

export function AppTourCallout({
  message,
  findTarget,
  onClose,
}: AppTourCalloutProps) {
  const [area, setArea] = useState<TargetArea | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const bringTargetIntoView = useEffectEvent(() => {
    findTarget()?.scrollIntoView?.({ block: "nearest" });
  });
  const followTarget = useEffectEvent(() => {
    const next = measureShownTarget(findTarget());
    setArea((current) => (isSameArea(current, next) ? current : next));
  });

  // 示す所の上に何かが重なったことや、送られて動いたことは、まとめて知らされないので、毎フレーム読む。
  useEffect(() => {
    bringTargetIntoView();
    let frame = window.requestAnimationFrame(function follow() {
      followTarget();
      frame = window.requestAnimationFrame(follow);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const isShown = area !== null;
  const closeByPress = useEffectEvent((event: PointerEvent) => {
    const isInside =
      event.target instanceof Node &&
      contentRef.current?.contains(event.target);
    if (!isInside) onClose();
  });
  // 押した操作で示す所が無くなると、Popover は外を押したと知らせる前に外れるので、画面より先に受ける。
  useEffect(() => {
    if (!isShown) return;
    document.addEventListener("pointerdown", closeByPress, true);
    return () =>
      document.removeEventListener("pointerdown", closeByPress, true);
  }, [isShown]);

  if (area === null) return null;

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {createPortal(
        <div
          aria-hidden="true"
          // 示す所だけを残して、周りを暗くする。押す操作は受けないので、アプリはそのまま使える。
          className="pointer-events-none fixed z-(--layer-overlay) animate-in rounded-md outline-3 outline-background duration-(--duration-slow) ease-enter fade-in [box-shadow:0_0_0_200vmax_color-mix(in_oklab,var(--foreground)_60%,transparent)] motion-reduce:animate-none"
          style={{
            left: area.left - TARGET_MARGIN_PX,
            top: area.top - TARGET_MARGIN_PX,
            width: area.width + TARGET_MARGIN_PX * 2,
            height: area.height + TARGET_MARGIN_PX * 2,
          }}
        >
          <PopoverAnchor asChild>
            <div className="size-full" />
          </PopoverAnchor>
        </div>,
        document.body,
      )}
      <PopoverContent
        ref={contentRef}
        // 開いた `dialog` があると画面の行き来の動きが省かれる。案内は操作を止めないので、省かせない。
        role="note"
        sideOffset={6}
        collisionPadding={12}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div
          // Popover は Tab を中の操作だけで回す。案内は操作を止めないので、外へ進めるようにする。
          onKeyDown={(event) => {
            if (event.key === "Tab") event.stopPropagation();
          }}
          className="grid gap-3"
        >
          <p className="text-body font-medium break-keep">
            <PhrasedText text={message} />
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              閉じる
            </Button>
          </div>
        </div>
        <PopoverArrow />
      </PopoverContent>
    </Popover>
  );
}
