export const takuzuCellButtonClassName =
  "touch-manipulation select-none outline-none transition-colors duration-(--duration-fast) focus-visible:z-10 focus-visible:bg-play-selected focus-visible:[--play-own-color:var(--play-own-on-selected)] disabled:cursor-default enabled:not-aria-disabled:hover:bg-play-related enabled:not-aria-disabled:active:bg-play-selected";

export const takuzuFocusFrameClassName =
  "pointer-events-none absolute inset-0 outline-2 outline-solid -outline-offset-2 outline-play-own/70 opacity-0 group-data-violated:outline-play-selected group-focus-visible:opacity-100";

export const takuzuCurrentCellClassName =
  "z-10 bg-play-selected [--play-own-color:var(--play-own-on-selected)] outline-2 outline-solid -outline-offset-2 outline-play-own/70";
