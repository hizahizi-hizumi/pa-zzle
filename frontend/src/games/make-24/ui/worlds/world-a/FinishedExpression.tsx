import { useLayoutEffect, useRef } from "react";

type FinishedExpressionProps = { text: string; reducedMotion: boolean };

/** 固まった24の下に現れる、遊んだ人の式。 */
export function FinishedExpression({
  text,
  reducedMotion,
}: FinishedExpressionProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (reducedMotion) {
      return;
    }
    const appear = ref.current?.animate(
      [
        { opacity: 0, scale: "1.12" },
        { opacity: 1, scale: "1" },
      ],
      { delay: 1380, duration: 180, easing: "ease-in", fill: "backwards" },
    );
    return () => appear?.cancel();
  }, [reducedMotion]);

  return (
    <p
      ref={ref}
      className="pointer-events-none absolute inset-x-0 top-[70cqw] text-center font-bold text-[#f6c247] leading-none"
      style={{ fontSize: `${Math.min(8, 92 / (text.length * 0.6))}cqw` }}
    >
      {text}
    </p>
  );
}
