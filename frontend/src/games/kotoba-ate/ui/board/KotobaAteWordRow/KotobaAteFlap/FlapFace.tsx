import { isSmallKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteFlapMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

export type FlapFaceTone = "waiting" | "input" | "next";

type FlapFaceProps = {
  kana: string;
  mark?: KotobaAteMark;
  tone: FlapFaceTone;
  tentative?: boolean;
};

const unmarkedSurfaces = {
  waiting: "bg-[#2a2e33]",
  input: "bg-[#454b54]",
  next: "bg-[#454b54] shadow-[inset_0_-3px_0_#f4f1e8]",
} as const satisfies Record<FlapFaceTone, string>;

export function FlapFace({
  kana,
  mark,
  tone,
  tentative = false,
}: FlapFaceProps) {
  const appearance =
    mark === undefined ? null : kotobaAteFlapMarkAppearances[mark];
  return (
    <span
      className={cn(
        "absolute inset-0 flex items-center justify-center overflow-hidden rounded-[3px]",
        appearance?.surface ?? unmarkedSurfaces[tone],
      )}
    >
      {appearance?.disc ? (
        <span
          className={cn(
            "absolute inset-y-[3%] aspect-square rounded-full",
            appearance.disc,
          )}
        />
      ) : null}
      <span
        className={cn(
          "relative",
          appearance?.kana ?? "text-[#f4f1e8]",
          tentative && "opacity-45",
          // 「ぽ」のように幅のある字の濁点・半濁点も丸に収まる大きさ。
          appearance?.disc && "text-[0.9em]",
          // 書体の小さい文字は1文字だけだと元の文字と見分けにくいので、さらに小さく、下に寄せる。
          isSmallKotobaAteKana(kana) && "translate-y-[16%] text-[0.76em]",
        )}
      >
        {kana}
      </span>
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/35" />
    </span>
  );
}
