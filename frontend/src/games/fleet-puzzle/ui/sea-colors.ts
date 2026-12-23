export const seaColors = {
  shore: "#e4edf0",
  haze: "#bcd3dc",
  water: "#4f93b5",
  "water-ripple": "#a9d0e2",
  "grid-line": "#e4edf0",
  hull: "#33434f",
  deck: "#e9e2d2",
  ink: "#1f3441",
  alert: "#b93f2b",
} as const;

export const seaColorStyle = Object.fromEntries(
  Object.entries(seaColors).map(([name, color]) => [`--sea-${name}`, color]),
);
