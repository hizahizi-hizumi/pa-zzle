import { type ReactNode, useId } from "react";

type HowToPlayExampleProps = {
  figure: ReactNode;
  caption?: ReactNode;
};

export function HowToPlayExample({ figure, caption }: HowToPlayExampleProps) {
  const captionId = useId();

  if (caption === undefined) {
    return (
      <figure className="flex flex-col items-center">
        <div className="flex">{figure}</div>
      </figure>
    );
  }

  return (
    <figure
      aria-labelledby={captionId}
      // 盤面の縁の外に出す印が言葉に触れない間を取る。
      className="flex flex-col items-center gap-3"
    >
      <div className="flex">{figure}</div>
      <figcaption
        id={captionId}
        className="flex min-h-6 items-center justify-center self-stretch text-supporting"
      >
        {caption}
      </figcaption>
    </figure>
  );
}
