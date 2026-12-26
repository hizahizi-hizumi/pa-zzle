import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md on-frame:rounded-none text-supporting font-medium transition-all disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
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
        // 縁の面を広く取れない広い画面と横向きのスマートフォンでは、マットの上に置くので primary に戻す。
        "frame-rail":
          "rounded-none bg-frame-mat text-[#202a2d] hover:bg-frame-mat/90 focus-visible:outline-[#f3f4f2] lg:bg-primary lg:text-primary-foreground lg:hover:bg-primary/90 lg:focus-visible:outline-ring landscape-phone:bg-primary landscape-phone:text-primary-foreground landscape-phone:hover:bg-primary/90 landscape-phone:focus-visible:outline-ring",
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
        // 横向きのスマートフォンでは、台紙の高さを残すよう低くする。
        "frame-rail": "h-10 px-6 has-[>svg]:px-4 landscape-phone:h-8",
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
