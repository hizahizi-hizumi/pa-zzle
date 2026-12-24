/** 朝霧の海。霧がまだ晴れていないマス・晴れた海・最初から見えていた深い海の順に濃くする。 */
const seaColors = {
  ground: "#eceff0",
  mist: "#cdd9dd",
  "mist-line": "#ffffff",
  water: "#2b7086",
  "given-water": "#174c60",
  glint: "#8cc3d1",
  hull: "#f7f8f6",
  deck: "#c9925a",
  plank: "#ab7743",
  superstructure: "#93a5ad",
  tower: "#e6ecee",
  funnel: "#26353c",
  gun: "#3d505a",
  "gun-hatch": "#647983",
  "misty-hull": "#b9d3da",
  ink: "#17323d",
  "settled-ink": "#7f939b",
  "fillable-ink": "#1f667c",
  "fillable-ground": "#cfe2e7",
  "found-ship": "#c3d2d7",
  alert: "#cf3d25",
  "alert-ink": "#ffffff",
} as const;

export const seaColorStyle = Object.fromEntries(
  Object.entries(seaColors).map(([name, color]) => [`--sea-${name}`, color]),
);
