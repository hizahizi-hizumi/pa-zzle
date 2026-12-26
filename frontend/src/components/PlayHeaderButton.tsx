import type { ComponentProps } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PlayHeaderButtonProps = Omit<
  ComponentProps<typeof Button>,
  "type" | "variant" | "size" | "asChild"
>;

/** プレイ画面の見出しの両端に置く操作。36px の丸で見せ、押せる範囲は周りの余白を含む 40px 四方にする。 */
export function PlayHeaderButton({
  className,
  ...props
}: PlayHeaderButtonProps) {
  return (
    <Button
      type="button"
      size="icon"
      className={cn(
        "relative m-0.5 rounded-full bg-(--play-line-color,var(--foreground)) text-(--play-touch,var(--background)) after:absolute after:-inset-0.5 after:content-[''] hover:bg-(--play-line-color,var(--foreground))/85",
        className,
      )}
      {...props}
    />
  );
}
