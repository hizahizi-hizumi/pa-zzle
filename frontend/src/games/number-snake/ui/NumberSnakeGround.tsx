import { numberSnakeToneStyle } from "@/games/number-snake/ui/number-snake-tone";

export function NumberSnakeGround() {
  return (
    <div
      className="size-full bg-(--snake-ground)"
      style={numberSnakeToneStyle}
    />
  );
}
