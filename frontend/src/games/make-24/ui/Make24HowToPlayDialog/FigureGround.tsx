import { Make24Ground } from "@/games/make-24/ui/Make24Ground";

/** 式の欄の地と例の面の地が同じ色で溶け合わないよう、例の面はプレイ画面と同じ地にする。 */
export function FigureGround() {
  return (
    <div className="size-full overflow-hidden rounded-lg border border-border">
      <Make24Ground />
    </div>
  );
}
