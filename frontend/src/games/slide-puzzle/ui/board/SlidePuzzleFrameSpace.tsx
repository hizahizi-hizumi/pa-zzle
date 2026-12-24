import type { ReactNode } from "react";

type SlidePuzzleFrameSpaceProps = {
  children: ReactNode;
};

/** 盤面の外へはみ出す枠が周りの表示に重ならないよう、枠の分だけ盤面を内側へ寄せる。 */
export function SlidePuzzleFrameSpace({
  children,
}: SlidePuzzleFrameSpaceProps) {
  return <div className="size-full p-[2.2%]">{children}</div>;
}
