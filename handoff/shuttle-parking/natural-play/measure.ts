// ウォーターソートと同じ考え方（作る→目先の自然な手で何度も遊ばせる→詰んだ割合で分ける）を送迎パーキングに当てた供給の測定。
// 使い方: bun measure.ts <frontend/src/games/shuttle-parking の絶対パス> <1段あたりの候補数> <規模1〜5。0は今の25問だけ> <seed>
const G = Bun.argv[2]! + "/"; const N = Number(Bun.argv[3] ?? 60); const LV = Number(Bun.argv[4] ?? 5); const SEED = Number(Bun.argv[5] ?? 1);
const R = await import(G + "puzzle/rules.ts"); const L = await import(G + "puzzle/lot.ts");
const PP = await import(G + "problem/problem-pool.ts");
type Car = { row: number; column: number; orientation: "horizontal" | "vertical"; capacity: number; color: string };
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T,>(a: T[], r: () => number) => a[Math.floor(r() * a.length)]!;
const BAYS = 4;
/** 置く時点で上か右へ出られる車だけを置く。盤が埋まりきったら null。 */
function placeCars(size: number, count: number, r: () => number): Omit<Car, "color">[] | null {
  const occ = new Uint8Array(size * size); const out: Omit<Car, "color">[] = [];
  for (let k = 0; k < count; k++) {
    let ok: { c: Omit<Car, "color">; near: number }[] = [];
    const u = r(); const cap = u < 0.45 ? 2 : u < 0.85 ? 3 : 4;
    for (const o of ["horizontal", "vertical"] as const) for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
      let good = true;
      if (o === "horizontal") { if (column + cap > size) continue; for (let c = column; c < size && good; c++) if (occ[row * size + c]) good = false; }
      else { if (row + cap > size) continue; for (let y = 0; y < row + cap && good; y++) if (occ[y * size + column]) good = false; }
      if (good) ok.push({ c: { row, column, orientation: o, capacity: cap }, near: 0 });
    }
    if (!ok.length) return null;
    // 出口から遠い所を先に埋め、車が重なり合うようにする。
    const dist = (c: Omit<Car, "color">) => c.orientation === "horizontal" ? size - c.column - c.capacity : c.row;
    const a = [pick(ok, r).c, pick(ok, r).c, pick(ok, r).c].sort((x, y) => dist(y) - dist(x));
    const c = a[0]!; out.push(c);
    for (let i = 0; i < cap; i++) occ[c.orientation === "horizontal" ? c.row * size + c.column + i : (c.row + i) * size + c.column] = 1;
  }
  return out;
}
/** 出す順を1つ決め、枠4つで解けるように列を作る。だから必ず解ける。 */
function build(size: number, count: number, colors: number, r: () => number) {
  const pl = placeCars(size, count, r); if (!pl) return null;
  const cs = pl.map((_, i) => "abcdef"[i % colors]!); for (let i = cs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cs[i], cs[j]] = [cs[j]!, cs[i]!]; }
  const cars = pl.map((c, i) => ({ ...c, color: cs[i]! })); const lot = { size, openSides: ["top", "right"], cars };
  const B = blockers(lot); const left = new Set(cars.map((_, i) => i)); let wait: { color: string; rest: number }[] = []; const q: string[] = []; const order: number[] = [];
  while (left.size || wait.length) {
    const can = [...left].filter((i) => B[i]!.every((b) => !left.has(b)));
    if (left.size && wait.length < BAYS && (wait.length === 0 || r() < 0.75)) { const i = pick(can, r); left.delete(i); order.push(i); wait.push({ color: cars[i]!.color, rest: cars[i]!.capacity }); continue; }
    const w = pick(wait, r); const f = wait.find((x) => x.color === w.color)!; const n = r() < 0.6 ? f.rest : 1 + Math.floor(r() * f.rest);
    for (let i = 0; i < n; i++) q.push(f.color); f.rest -= n; wait = wait.filter((x) => x.rest > 0);
  }
  return { lot, passengers: q, bayCount: BAYS, order };
}
/** 作ったときの順で、アプリのルールで最後まで解けるか。 */
function replay(p: any): boolean {
  let s = R.createShuttleParkingInitialState(p);
  for (const id of p.order) { const e = R.exitShuttleParkingCar(p, s, id); if (e.outcome !== "exited") return false; s = e.state; }
  return R.isShuttleParkingCleared(p, s);
}
function blockers(lot: any): number[][] {
  const own = new Map<string, number>(); lot.cars.forEach((c: any, i: number) => L.listShuttleParkingCarCells(c).forEach((z: any) => own.set(z.row + ":" + z.column, i)));
  return lot.cars.map((c: any) => { const sides = L.listShuttleParkingCarExitSides(lot, c); return [...new Set(L.listShuttleParkingPathCells(lot, c, sides[0]).map((z: any) => own.get(z.row + ":" + z.column)).filter((o: any) => o !== undefined))] as number[]; });
}
/** random: 先頭の色の車があればそれ、無ければ何でも。dig: 無ければ、先頭の色の車をいちばん少ない台数で掘れる手。 */
function play(p: any, B: number[][], mode: "random" | "dig", r: () => number): { win: boolean; out: number } {
  let s = R.createShuttleParkingInitialState(p);
  for (let out = 0; ; out++) {
    if (R.isShuttleParkingCleared(p, s)) return { win: true, out };
    const mv = R.listShuttleParkingExitableCarIds(p, s).map((id: number) => ({ id, st: R.exitShuttleParkingCar(p, s, id).state })).filter((m: any) => m.st && !R.isShuttleParkingStuck(p, m.st));
    if (!mv.length) return { win: false, out };
    const head = p.passengers[s.boardedCount]; let c = mv.filter((m: any) => p.lot.cars[m.id].color === head);
    if (!c.length && mode === "dig") {
      const L0 = new Set<number>(s.parkedCarIds); const need = (i: number, a = new Set<number>()) => { for (const b of B[i]!) if (L0.has(b) && !a.has(b)) { a.add(b); need(b, a); } return a; };
      const t = [...L0].filter((i) => p.lot.cars[i].color === head).map((i) => need(i)); const m = Math.min(...t.map((x) => x.size));
      const w = new Set(t.filter((x) => x.size === m).flatMap((x) => [...x])); c = mv.filter((m: any) => w.has(m.id));
    }
    s = pick(c.length ? c : mv, r).st;
  }
}
function stuck(p: any, r: () => number) { const B = blockers(p.lot); const f = (m: "random" | "dig") => { let k = 0; for (let i = 0; i < 60; i++) if (!play(p, B, m, r).win) k++; return k / 60; }; return { random: f("random"), dig: f("dig") }; }
const band = (x: number[]) => [x.filter((v) => v <= 0.05), x.filter((v) => v > 0.05 && v <= 0.35), x.filter((v) => v > 0.35 && v <= 0.7), x.filter((v) => v > 0.7 && v <= 0.9), x.filter((v) => v > 0.9)].map((a) => a.length).join(" / ");
const med = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)];
console.log("帯: ≤5% / 5〜35% / 35〜70% / 70〜90% / >90%");
for (const [lv, size, cars, colors] of [[1, 7, 11, 3], [2, 8, 15, 4], [3, 9, 20, 5], [4, 10, 25, 5], [5, 11, 31, 6]] as const) {
  if (lv !== LV) continue;
  const r = rng(SEED * 1000 + lv); const t0 = performance.now(); const a: { random: number; dig: number }[] = []; const runs: number[] = []; const ppl: number[] = []; let tries = 0;
  while (a.length < N) { tries++; const p = build(size, cars, colors, r); if (!p) continue; if (!replay(p)) throw new Error("作った順で解けない"); a.push(stuck(p, r)); runs.push(p.passengers.join("").match(/(.)\1*/g)!.length); ppl.push(p.passengers.length); }
  const ms = (performance.now() - t0) / N;
  console.log(`規模${lv} ${size}x${size} ${cars}台 ${colors}色 人数中央${med(ppl)} 塊中央${med(runs)} 作成 ${N}/${tries} 1問${ms.toFixed(1)}ms`);
  console.log(`  random 中央${med(a.map((x) => x.random))!.toFixed(2)}  ${band(a.map((x) => x.random))}`); console.log(`  dig    中央${med(a.map((x) => x.dig))!.toFixed(2)}  ${band(a.map((x) => x.dig))}`);
}
if (LV === 0) { console.log("今の25問（random / dig）"); const r = rng(7);
for (const l of ["1", "2", "3", "4", "5"]) console.log(l, PP.listShuttleParkingPoolEntries(l).map((e: any) => { const x = stuck(PP.restoreShuttleParkingSeed(e[0]).problem, r); return `${x.random.toFixed(2)}/${x.dig.toFixed(2)}`; }).join("  ")); }
