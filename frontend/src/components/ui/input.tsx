import type * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="input"
      // 枠と下線は、アイコンやボタンと合わせて囲む側が引く。
      className={cn(
        "h-9 w-full min-w-0 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
