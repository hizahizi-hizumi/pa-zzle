import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-supporting font-medium transition-all disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive/60",
        outline:
          "border bg-background hover:bg-accent hover:text-accent-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        quiet:
          "text-muted-foreground font-normal hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        bare: "text-muted-foreground hover:text-foreground",
        "title-entry":
          "text-muted-foreground animate-in fade-in duration-(--duration-slow) ease-enter motion-reduce:animate-none",
        "result-action": "result-action transition-none",
        "result-action-primary": "result-action result-action--primary transition-none",
        // game-color: ゲームの色（`--game-color`）で塗る、そのゲームを始める操作。
        "game-color":
          "rounded-none bg-(--game-color) text-white hover:bg-(--game-color)/90",
        // field: 押すと入力欄が開く、入力欄の姿をした入口。
        field:
          "justify-start rounded-none border-b border-current text-muted-foreground font-normal hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        context: "h-8 rounded-md gap-1.5 px-3 text-[11px] has-[>svg]:px-2.5",
        compact: "h-8 rounded-md gap-1.5 px-1.5",
        fill: "h-full w-full",
        result: "",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        "game-ground":
          "h-18 w-full text-lg font-semibold tracking-[0.08em]",
        field:
          "h-12 w-full gap-3 px-1 text-body [&_svg:not([class*='size-'])]:size-5",
        // level-mosaic: 縮図の下に、レベルの名前と数を縦に並べる選択肢。
        "level-mosaic":
          "group/button grid w-full justify-stretch justify-items-start gap-1 rounded-sm [&_svg:not([class*='size-'])]:size-auto",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
        // touch: 指で押しやすい標準の高さに、本文と同じ大きさの言葉を置く。
        touch: "h-11 rounded-md px-6 text-body has-[>svg]:px-4",
        // icon-touch: 本文のそばに置く 36px のアイコンのボタン。押せる範囲を周りへ 44px 四方まで広げる。
        "icon-touch":
          "relative touch-target size-9 rounded-md [&_svg:not([class*='size-'])]:size-5",
      },
      // 見た目を変えずに、押せる範囲を 44px 四方まで広げる。隣に押せるものがあるときは、広げる側を片方に寄せる。
      touchTarget: {
        expanded: "relative touch-target",
        "expanded-left": "relative touch-target after:right-0 after:left-auto",
        "expanded-right": "relative touch-target after:left-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  touchTarget,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, touchTarget, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
