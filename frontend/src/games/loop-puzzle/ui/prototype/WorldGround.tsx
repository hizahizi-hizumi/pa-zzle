import type { CSSProperties } from "react";
import type { SelectableWorldId } from "@/games/loop-puzzle/ui/prototype/world-store";

const grounds: Record<SelectableWorldId, CSSProperties> = {
  // 工作台に敷いた、生成りの麻布
  thread: {
    backgroundColor: "#ece6da",
    backgroundImage:
      "repeating-linear-gradient(0deg, rgb(150 130 95 / .13) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgb(150 130 95 / .13) 0 1px, transparent 1px 4px)",
  },
  // 台所のギンガムチェックの布
  cookie: {
    backgroundColor: "#f4f8fa",
    backgroundImage:
      "linear-gradient(90deg, rgb(120 175 205 / .24) 50%, transparent 50%), linear-gradient(rgb(120 175 205 / .24) 50%, transparent 50%)",
    backgroundSize: "44px 44px",
  },
  // 子ども部屋の木の床
  rail: {
    backgroundColor: "#ecd8b8",
    backgroundImage:
      "repeating-linear-gradient(90deg, rgb(150 105 50 / .32) 0 1.5px, transparent 1.5px 62px), repeating-linear-gradient(90deg, transparent 0 62px, rgb(170 120 60 / .1) 62px 124px)",
  },
  // 牧草地
  farm: {
    backgroundColor: "#cfe5a5",
    backgroundImage:
      "radial-gradient(circle at 20% 30%, rgb(110 160 60 / .28) 0 2px, transparent 2.5px), radial-gradient(circle at 70% 75%, rgb(110 160 60 / .28) 0 2px, transparent 2.5px)",
    backgroundSize: "46px 52px",
  },
  // 店先のれんがの壁
  neon: {
    backgroundColor: "#d9c3bd",
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><rect width="64" height="40" fill="#e9dcd7"/><g fill="#d6bcb5"><rect x="1" y="1" width="62" height="18" rx="1.5"/><rect x="33" y="21" width="62" height="18" rx="1.5"/><rect x="-31" y="21" width="62" height="18" rx="1.5"/></g></svg>',
    )}")`,
  },
  // 木くずの散った作業台
  saw: {
    backgroundColor: "#e9ddc8",
    backgroundImage:
      "radial-gradient(ellipse at 18% 62%, rgb(196 150 85 / .5) 0 1.5px, transparent 2px), radial-gradient(ellipse at 63% 22%, rgb(196 150 85 / .5) 0 1.2px, transparent 1.8px), radial-gradient(ellipse at 82% 80%, rgb(196 150 85 / .45) 0 1.8px, transparent 2.3px), radial-gradient(ellipse at 40% 88%, rgb(196 150 85 / .4) 0 1px, transparent 1.6px)",
    backgroundSize: "61px 73px, 47px 59px, 83px 67px, 37px 41px",
  },
};

/** 見出しとブランドの帯に模様を重ねず、色だけでつなげる。 */
const patternMask =
  "linear-gradient(to bottom, transparent 5.25rem, black 8rem, black calc(100% - 3rem), transparent calc(100% - 1rem))";

export function WorldGround({ world }: { world: SelectableWorldId }) {
  const { backgroundColor, ...pattern } = grounds[world];
  return (
    <div className="size-full" style={{ backgroundColor }}>
      <div
        className="size-full"
        style={{
          ...pattern,
          maskImage: patternMask,
          WebkitMaskImage: patternMask,
        }}
      />
    </div>
  );
}
