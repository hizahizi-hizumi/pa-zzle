import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Tabs as TabsPrimitive } from "radix-ui"

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col",
        className
      )}
      {...props}
    />
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center rounded-md p-[3px] text-muted-foreground group-data-[orientation=horizontal]/tabs:h-9 group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-muted",
        // flat: 選んだ項目を浮かせず、地の色の違いだけで示す。
        flat: "bg-muted",
        line: "gap-1 bg-transparent",
      },
      // stacked: タブを横幅いっぱいに等分し、各タブの中身（名前と補足の値など）を縦に積む。
      layout: {
        default: "",
        stacked: "w-full group-data-[orientation=horizontal]/tabs:h-auto",
        // section: 画面の区切りとして、タブを横幅いっぱいに等分し、本文と同じ大きさの名前を並べる。
        section: "w-full p-0 group-data-[orientation=horizontal]/tabs:h-auto",
        // frame-rail: 額の縁の面に刷った、横幅いっぱいに等分して1行に並べるタブにする。
        "frame-rail": "grid w-full auto-cols-fr grid-flow-col items-stretch justify-normal gap-0 rounded-none bg-transparent px-1.5 py-0 group-data-[orientation=horizontal]/tabs:h-auto lg:px-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      layout: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  layout = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      data-layout={layout}
      className={cn(tabsListVariants({ variant, layout }), className)}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-sm border border-transparent px-2 py-1 text-supporting font-medium whitespace-nowrap text-foreground/60 transition-all group-data-[orientation=vertical]/tabs:w-full group-data-[orientation=vertical]/tabs:justify-start hover:text-foreground outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 group-data-[variant=default]/tabs-list:data-[state=active]:shadow-raised group-data-[variant=line]/tabs-list:data-[state=active]:shadow-none dark:text-muted-foreground dark:hover:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0",
        // frame-rail のタブは難易度の帯などの図を中に描くので、アイコンの大きさにそろえない。
        "group-data-[layout=default]/tabs-list:[&_svg:not([class*='size-'])]:size-4 group-data-[layout=stacked]/tabs-list:[&_svg:not([class*='size-'])]:size-4",
        "group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-transparent dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent",
        "data-[state=active]:bg-background data-[state=active]:text-foreground dark:data-[state=active]:border-input dark:data-[state=active]:bg-input/30 dark:data-[state=active]:text-foreground",
        // flat は低いので、見た目を変えずに、押せる範囲だけを上下へ 44px まで広げる。
        "group-data-[variant=flat]/tabs-list:before:absolute group-data-[variant=flat]/tabs-list:before:inset-x-0 group-data-[variant=flat]/tabs-list:before:top-1/2 group-data-[variant=flat]/tabs-list:before:h-11 group-data-[variant=flat]/tabs-list:before:-translate-y-1/2",
        "group-data-[layout=stacked]/tabs-list:h-auto group-data-[layout=stacked]/tabs-list:min-w-0 group-data-[layout=stacked]/tabs-list:flex-col group-data-[layout=stacked]/tabs-list:gap-0 group-data-[layout=stacked]/tabs-list:px-1 group-data-[layout=stacked]/tabs-list:py-1",
        "group-data-[layout=section]/tabs-list:h-auto group-data-[layout=section]/tabs-list:min-w-0 group-data-[layout=section]/tabs-list:px-1 group-data-[layout=section]/tabs-list:py-1 group-data-[layout=section]/tabs-list:text-body",
        // 開いているタブは、額の中のマットの続きにする。
        "group-data-[layout=frame-rail]/tabs-list:h-auto group-data-[layout=frame-rail]/tabs-list:min-w-0 group-data-[layout=frame-rail]/tabs-list:flex-col group-data-[layout=frame-rail]/tabs-list:items-stretch group-data-[layout=frame-rail]/tabs-list:justify-start group-data-[layout=frame-rail]/tabs-list:gap-1 group-data-[layout=frame-rail]/tabs-list:rounded-none group-data-[layout=frame-rail]/tabs-list:border-0 group-data-[layout=frame-rail]/tabs-list:bg-transparent group-data-[layout=frame-rail]/tabs-list:px-1.5 group-data-[layout=frame-rail]/tabs-list:pt-1.5 group-data-[layout=frame-rail]/tabs-list:pb-[5px] group-data-[layout=frame-rail]/tabs-list:text-left group-data-[layout=frame-rail]/tabs-list:text-[#dfe4e7] group-data-[layout=frame-rail]/tabs-list:hover:text-white group-data-[layout=frame-rail]/tabs-list:hover:bg-white/6 group-data-[layout=frame-rail]/tabs-list:data-[state=active]:hover:bg-frame-mat group-data-[layout=frame-rail]/tabs-list:data-[state=active]:hover:text-[#202a2d] group-data-[layout=frame-rail]/tabs-list:[--muted-foreground:#a9b4bc] group-data-[layout=frame-rail]/tabs-list:[--ring:#f3f4f2] group-data-[layout=frame-rail]/tabs-list:data-[state=active]:bg-frame-mat group-data-[layout=frame-rail]/tabs-list:data-[state=active]:text-[#202a2d] group-data-[layout=frame-rail]/tabs-list:data-[state=active]:shadow-none group-data-[layout=frame-rail]/tabs-list:data-[state=active]:[--muted-foreground:#5d6a72] group-data-[layout=frame-rail]/tabs-list:landscape-phone:flex-row group-data-[layout=frame-rail]/tabs-list:landscape-phone:items-center group-data-[layout=frame-rail]/tabs-list:landscape-phone:justify-center group-data-[layout=frame-rail]/tabs-list:landscape-phone:gap-[5px] group-data-[layout=frame-rail]/tabs-list:landscape-phone:p-1",
        "after:absolute after:bg-foreground after:opacity-0 after:transition-opacity group-data-[orientation=horizontal]/tabs:after:inset-x-0 group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] group-data-[orientation=horizontal]/tabs:after:h-0.5 group-data-[orientation=vertical]/tabs:after:inset-y-0 group-data-[orientation=vertical]/tabs:after:-right-1 group-data-[orientation=vertical]/tabs:after:w-0.5 group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants }
