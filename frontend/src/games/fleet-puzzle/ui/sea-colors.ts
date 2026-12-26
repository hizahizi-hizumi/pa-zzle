/** 朝霧の海。晴れた海・最初から見えていた深い海の順に濃くする。 */
const seaColors = {
  water: "#5a97ad",
  "given-water": "#2f6d84",
  wave: "#dcedf2",
  hull: "#f7f8f6",
  deck: "#c9925a",
  plank: "#ab7743",
  superstructure: "#93a5ad",
  tower: "#e6ecee",
  funnel: "#26353c",
  gun: "#3d505a",
  "gun-hatch": "#647983",
  "fillable-ground": "rgb(255 255 255 / 0.62)",
  "alert-ink": "#ffffff",
} as const;

export const seaColorStyle = Object.fromEntries(
  Object.entries(seaColors).map(([name, color]) => [`--sea-${name}`, color]),
);
