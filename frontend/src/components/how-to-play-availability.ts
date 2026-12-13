export type HowToPlayAvailability = "always" | "fine-pointer";

export const howToPlayAvailabilityClassNames = {
  always: null,
  "fine-pointer": "hidden pointer-fine:block",
} as const satisfies Record<HowToPlayAvailability, string | null>;
