"""ペグソリティア（peg-solitaire）スマホ操作の調査。標準ライブラリだけ、seed 固定。

    python3 <このファイル> layout     # 穴の間隔と、一画面に収まる盤の範囲
    python3 <このファイル> taps       # ペグを押してから穴を押すとき、狙いどおり跳ぶ割合・違う跳び方になる割合
    python3 <このファイル> drag       # 指で引くときの、離した所の決め方の比較
    python3 <このファイル> edge       # 盤の端の穴と、穴の外を押すことになる割合
    python3 <このファイル> occlusion  # 引いている間に指で隠れる割合
    python3 <このファイル> zoom       # 穴の間隔を保って盤を動かすとき、見える割合と動かす回数
    python3 <このファイル> all        # 上の全部
    python3 <このファイル> browser [--shots <ディレクトリ>]  # Chromium（node と Playwright が要る）

前提
- 端末の大きさは Playwright の端末定義。縦は 帯 28、見出し 72、下の帯 97（待った 48px のボタン1つ）、下端の面 12 を除く。
- 「間隔」は隣り合う穴の真ん中どうしの距離。押す所は、間隔と同じ一辺の四角（見えるペグより広い）。
- 指のぶれは、狙った所から x・y に独立な正規分布（σ8 をふつう、σ12 を荒い指と仮に置く。人の実測ではない）。
- 盤面は、1つのペグから逆向きに跳ばして作る（必ず1つにできる）。比べるための条件で、採用する問題の作り方ではない。
"""

from __future__ import annotations

import argparse
import json
import math
import os
import random
import statistics
import subprocess
import tempfile
from pathlib import Path

SEED = 20270102
DEVICES = {"iPhone 6 相当": (375, 667), "iPhone 16 相当": (393, 659), "PC": (1280, 800)}
PHONES = list(DEVICES)[:2]
DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))
Cell = tuple[int, int]


def rect(c: int, r: int) -> set[Cell]:
    return {(x, y) for y in range(r) for x in range(c)}


SHAPES: dict[str, set[Cell]] = {
    "十字 33穴（7×7）": {p for p in rect(7, 7) if 2 <= p[0] <= 4 or 2 <= p[1] <= 4},
    "フランス型 37穴（7×7）": {p for p in rect(7, 7) if abs(p[0] - 3) + abs(p[1] - 3) <= 4},
    "大きい十字 45穴（9×9）": {p for p in rect(9, 9) if 3 <= p[0] <= 5 or 3 <= p[1] <= 5},
    "菱形 41穴（9×9）": {p for p in rect(9, 9) if abs(p[0] - 4) + abs(p[1] - 4) <= 4},
    "正方形 6×6（36穴）": rect(6, 6),
    "正方形 8×8（64穴）": rect(8, 8),
}


def table(head: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for row in rows:
        print("| " + " | ".join(str(c) for c in row) + " |")
    print()


def build(holes: set[Cell], pegs: int, rng: random.Random) -> tuple[set[Cell], list[tuple[Cell, Cell]]]:
    """逆向きに跳ばして作った盤面と、その解き方（跳ぶペグ, 跳び先）。行き止まりなら作り直す。"""
    while True:
        board = {rng.choice(sorted(holes))}
        jumps: list[tuple[Cell, Cell]] = []
        while len(board) < pegs:
            options = []
            for x, y in sorted(board):
                for dx, dy in DIRS:
                    mid, start = (x + dx, y + dy), (x + 2 * dx, y + 2 * dy)
                    if mid in holes and start in holes and mid not in board and start not in board:
                        options.append(((x, y), mid, start))
            if not options:
                break
            end, mid, start = rng.choice(options)
            board = (board - {end}) | {mid, start}
            jumps.append((start, end))
        if len(board) == pegs:
            return board, jumps[::-1]


def landings(holes: set[Cell], board: set[Cell], a: Cell) -> list[Cell]:
    out = []
    for dx, dy in DIRS:
        mid, end = (a[0] + dx, a[1] + dy), (a[0] + 2 * dx, a[1] + 2 * dy)
        if mid in board and end in holes and end not in board:
            out.append(end)
    return out


def positions(holes: set[Cell], rng: random.Random, games: int) -> list[tuple[set[Cell], Cell, Cell]]:
    """解いていく途中の盤面と、その時に跳ばしたい手。"""
    out = []
    for _ in range(games):
        board, jumps = build(holes, round(len(holes) * 0.6), rng)
        for a, b in jumps:
            out.append((set(board), a, b))
            board = (board - {a, ((a[0] + b[0]) // 2, (a[1] + b[1]) // 2)}) | {b}
    return out


# ---------------------------------------------------------------- 大きさ


def area(device: str, pad: int, foot: int = 97) -> tuple[float, float]:
    w, h = DEVICES[device]
    return min(w - 2 * pad, 42 * 16), h - 28 - 72 - 12 - foot


def pitch(device: str, c: int, r: int, pad: int) -> float:
    w, h = area(device, pad)
    return min(w / c, h / r)


def cmd_layout() -> None:
    print("## 盤に使える広さ（幅×高さ px）。pad は左右の余白")
    table(["端末", "pad 12", "pad 16", "pad 24"], [[d] + ["%d×%d" % area(d, p) for p in (12, 16, 24)] for d in DEVICES])
    print("## 正方形の枠（十字・菱形も外側の列数と行数で決まる）の穴の間隔 px")
    table(["列×行"] + [f"{d} pad{p}" for p in (12, 16, 24) for d in PHONES] + ["PC"],
          [[f"{n}×{n}"] + [f"{pitch(d, n, n, p):.1f}" for p in (12, 16, 24) for d in PHONES] + [f"{pitch('PC', n, n, 16):.1f}"] for n in range(4, 13)])
    print("## 長方形の穴の間隔 px（pad 16。iPhone 6 相当 / iPhone 16 相当）")
    table(["列×行", "間隔", "穴の数"], [[f"{c}×{r}", " / ".join(f"{pitch(d, c, r, 16):.1f}" for d in PHONES), c * r]
                                 for c, r in ((4, 6), (5, 7), (6, 8), (6, 9), (7, 9), (7, 10), (8, 9), (8, 10), (8, 11), (9, 10), (9, 11), (9, 12), (10, 12), (8, 6), (9, 7))])
    print("## 間隔の目安ごとに、2つの端末の両方で収まる上限（pad 16）")
    rows = []
    for limit in (48, 44, 42, 40, 38, 36, 34, 32, 30):
        n = max(k for k in range(2, 20) if all(pitch(d, k, k, 16) >= limit for d in PHONES))
        m = max(r for r in range(n, 30) if all(pitch(d, n, r, 16) >= limit for d in PHONES))
        rows.append([limit, f"{n}×{n}", f"{n}列×{m}行"])
    table(["間隔 px 以上", "正方形の枠", "縦長"], rows)
    print("## 形ごとの穴の数と間隔（pad 16）")
    table(["形", "穴", "iPhone 6 相当", "iPhone 16 相当"],
          [[name, len(h)] + [f"{pitch(d, max(x for x, _ in h) + 1, max(y for _, y in h) + 1, 16):.1f}" for d in PHONES] for name, h in SHAPES.items()])


# ---------------------------------------------------------------- 押す・引く


def press(holes: set[Cell], c: Cell, s: float, rng: random.Random) -> tuple[float, float]:
    """狙った穴 c の真ん中からぶれた所。単位は間隔。s も間隔に対する比。"""
    return c[0] + rng.gauss(0, s), c[1] + rng.gauss(0, s)


def nearest(p: tuple[float, float]) -> Cell:
    return math.floor(p[0] + 0.5), math.floor(p[1] + 0.5)


def reach(p: tuple[float, float], options: list[Cell], limit: float) -> Cell | None:
    best = min(options, key=lambda o: math.dist(p, o), default=None)
    return best if best is not None and math.dist(p, best) <= limit else None


def cmd_taps(games: int = 25, repeat: int = 12) -> None:
    print("## ペグを押してから穴を押す。四角 = 押した四角の穴だけを受ける / 近く0.75 = 押した所が空いた穴なら、0.75 間隔以内の跳べる先にも入れる")
    print("20回跳ぶ間の回数は、1回あたりの割合の20倍")
    rows = []
    for sigma in (8, 12):
        for c in (28, 32, 34, 36, 38, 40, 44, 50):
            rng = random.Random(SEED)
            count = {"四角": [0, 0], "近く0.75": [0, 0]}
            one = total = 0
            for holes in SHAPES.values():
                for board, a, b in positions(holes, rng, games):
                    for _ in range(repeat):
                        total += 1
                        first, second = nearest(press(holes, a, sigma / c, rng)), press(holes, b, sigma / c, rng)
                        one += first == a
                        if first not in board:
                            continue
                        legal = landings(holes, board, first)
                        cell = nearest(second)
                        near = cell if cell in legal else None if cell in board else reach(second, legal, 0.75)
                        for name, got in (("四角", cell if cell in legal else None), ("近く0.75", near)):
                            if got is not None:
                                count[name][0 if (first, got) == (a, b) else 1] += 1
            rows.append([f"σ{sigma}", c, f"{one / total:.1%}"] + [v for name in count for v in (
                f"{count[name][0] / total:.1%}", f"{20 * (total - sum(count[name])) / total:.1f}回", f"{20 * count[name][1] / total:.3f}回")])
    print(f"盤面 {total // repeat} 件 × {repeat}回")
    table(["指", "間隔 px", "狙ったペグを押せた", "四角: 狙いどおり", "跳ばない（20回中）", "違う跳び方（20回中）", "近く0.75: 狙いどおり", "跳ばない（20回中）", "違う跳び方（20回中）"], rows)


def cmd_drag(games: int = 15, repeat: int = 8) -> None:
    print("## ペグを指で引いて離す。ペグは指の真ん中より「浮かせ」だけ上に見せる（30px + ペグの半径0.3間隔）")
    print("人の狙い方: 指 = 指を跳び先に合わせる / ペグ = 見えているペグを跳び先に合わせる")
    print("決め方: 指の四角 = 指の下の穴 / 指0.75・ペグ0.75 = その所から0.75間隔以内の跳べる先 / どちらか = 指かペグのどちらかが0.75以内 / 向き = 引いた向きで決め、1間隔以上引いたら跳ぶ")
    print("セルは 狙いどおり %（20回引く間に違う跳び方になる回数）")
    names = ("指の四角", "指0.75", "ペグ0.75", "どちらか", "向き")
    rows = []
    for sigma in (8, 12):
        for c in (32, 34, 36, 38, 40, 44, 50):
            for aim in ("指", "ペグ"):
                rng = random.Random(SEED)
                count = {name: [0, 0] for name in names}
                total = 0
                lift = 30 / c + 0.3
                for holes in SHAPES.values():
                    for board, a, b in positions(holes, rng, games):
                        for _ in range(repeat):
                            total += 1
                            start = press(holes, a, sigma / c, rng)
                            first = nearest(start)
                            if first not in board:
                                continue
                            legal = landings(holes, board, first)
                            hit = press(holes, b, sigma / c, rng)
                            finger = hit if aim == "指" else (hit[0], hit[1] + lift)
                            peg = (finger[0], finger[1] - lift)
                            dx, dy = finger[0] - start[0], finger[1] - start[1]
                            step = (int(math.copysign(2, dx)), 0) if abs(dx) >= abs(dy) else (0, int(math.copysign(2, dy)))
                            way = (first[0] + step[0], first[1] + step[1])
                            f, p = reach(finger, legal, 0.75), reach(peg, legal, 0.75)
                            # 指とペグが別々の跳び先に届くときは、近い方を採る。
                            either = min((q for q in (f, p) if q), key=lambda q: min(math.dist(finger, q), math.dist(peg, q)), default=None)
                            got = (nearest(finger) if nearest(finger) in legal else None, f, p, either, way if way in legal and max(abs(dx), abs(dy)) >= 1 else None)
                            for name, g in zip(names, got):
                                if g is not None:
                                    count[name][0 if (first, g) == (a, b) else 1] += 1
                rows.append([f"σ{sigma}", c, aim] + [f"{count[n][0] / total:.1%}（{20 * count[n][1] / total:.2f}）" for n in names])
    print(f"盤面 {total // repeat} 件 × {repeat}回")
    table(["指", "間隔 px", "狙い方", *names], rows)


def cmd_edge() -> None:
    rng = random.Random(SEED)
    print("## 跳び先が盤の端（上下左右のどれかに穴が無い）にある割合と、端の穴を狙って穴の外を押す割合")
    rows = []
    for name, holes in SHAPES.items():
        pos = positions(holes, rng, 60)
        rim = [b for _, _, b in pos if any((b[0] + dx, b[1] + dy) not in holes for dx, dy in DIRS)]
        line: list[object] = [name, f"{len(rim) / len(pos):.0%}"]
        for c in (38, 44, 50):
            out = near = 0
            for _ in range(20000):
                p = press(holes, rng.choice(rim), 8 / c, rng)
                if nearest(p) not in holes:
                    out += 1
                    near += reach(p, sorted(holes), 1.0) is not None
            line += [f"{out / 20000:.2%}", f"{(out - near) / 20000:.2%}"]
        rows.append(line)
    table(["形", "端への跳びの割合"] + [f"{c}px: {t}" for c in (38, 44, 50) for t in ("外を押す", "近い穴に入れた後も外")], rows)


def cmd_occlusion() -> None:
    print("## 引いている間に指で隠れる割合（指は半径 30px の円と、その下へ続く幅 60px の帯。ペグの半径は 0.3 間隔）")
    print("浮かせない: 指の真ん中にペグ / 浮かせる: ペグの下端を指の真ん中の 30px 上に置く（指が跳び先の下に来る）")

    def hidden(center: tuple[float, float], radius: float, finger: tuple[float, float]) -> float:
        n = k = 0
        for i in range(-20, 21):
            for j in range(-20, 21):
                x, y = center[0] + radius * i / 20, center[1] + radius * j / 20
                if math.dist((x, y), center) > radius:
                    continue
                n += 1
                k += math.dist((x, y), finger) <= 30 or (abs(x - finger[0]) <= 30 and y >= finger[1])
        return k / n

    rows = []
    for c in (36, 38, 44, 50):
        r = 0.3 * c
        for label, lift in (("浮かせない", 0.0), ("浮かせる", 30 + r)):
            # 跳び先を原点に置き、ペグがそこへ来たとき
            f = (0.0, lift)
            rows.append([c, label, f"{lift:.0f}", f"{hidden((0, 0), r, f):.0%}"] + [f"{hidden((dx * c, dy * c), r, f):.0%}" for dx, dy in ((-1, 0), (0, 1), (0, -1))])
    table(["間隔 px", "見せ方", "浮かせ px", "ペグと跳び先", "右へ跳ぶときの跳び越す相手", "上へ跳ぶときの跳び越す相手", "下へ跳ぶときの跳び越す相手"], rows)


# ---------------------------------------------------------------- 盤を動かす


def cmd_zoom(games: int = 200) -> None:
    rng = random.Random(SEED)
    w, h = area("iPhone 6 相当", 16)
    print("## 穴の間隔を保って盤を動かす（iPhone 6 相当、pad 16、ペグは穴の6割から1つまで）。跳ぶペグ・相手・跳び先の3つが全部見えなければ1回動かす")
    rows = []
    for n in (9, 10, 11, 12):
        holes = rect(n, n)
        for c in (40, 44, 50):
            vc, vr = min(n, int(w // c)), min(n, int(h // c))
            moves = []
            for _ in range(games):
                _, jumps = build(holes, round(n * n * 0.6), rng)
                ox, oy, m = (n - vc) // 2, (n - vr) // 2, 0
                for a, b in jumps:
                    x0, x1, y0, y1 = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])
                    nx, ny = min(max(ox, x1 - vc + 1), x0), min(max(oy, y1 - vr + 1), y0)
                    m += (nx, ny) != (ox, oy)
                    ox, oy = nx, ny
                moves.append(m)
            rows.append([f"{n}×{n}", c, f"{pitch('iPhone 6 相当', n, n, 16):.1f}", f"{min(1, w / c / n) * min(1, h / c / n):.0%}", len(jumps), f"{statistics.median(moves):g}"])
    table(["盤", "保つ間隔 px", "全体を見せたときの間隔 px", "見える割合", "跳ぶ回数", "動かす回数の中央値"], rows)


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>*{box-sizing:border-box;margin:0}#f{position:fixed;inset:0;overflow:hidden;background:#d5dbe6}
#b{position:absolute;user-select:none;-webkit-touch-callout:none}#b i{position:absolute;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}
.h{background:#b3bccd}.p{background:#2c3f63}.s{outline:3px solid #fffefb}#u{position:absolute;left:50%;bottom:39px;width:48px;height:48px;margin-left:-24px;border-radius:50%;background:#fffefb}
#n{position:absolute;top:28px;height:72px;width:100%;text-align:center;font:600 14px/40px sans-serif}</style>
<div id="f"><div id="n">ペグソリティア</div><div id="b"></div><div id="u"></div></div><script>
let H,P,C,R,c,sel=null,drag=null;const b=document.getElementById('b'),k=(x,y)=>x+','+y;window.cancels=0;window.jumps=0;
window.setup=(holes,pegs,action)=>{H=new Set(holes.map(p=>k(...p)));P=new Set(pegs.map(p=>k(...p)));C=Math.max(...holes.map(p=>p[0]))+1;R=Math.max(...holes.map(p=>p[1]))+1;
c=Math.min(Math.min(innerWidth-32,672)/C,(innerHeight-209)/R);b.style.touchAction=action;b.style.width=C*c+'px';b.style.height=R*c+'px';b.style.left=(innerWidth-C*c)/2+'px';b.style.top=100+(innerHeight-209-R*c)/2+'px';sel=drag=null;cancels=jumps=0;draw()};
function dot(x,y,r,cl){const i=document.createElement('i');i.className=cl;i.style.cssText=`left:${x}px;top:${y}px;width:${2*r}px;height:${2*r}px`;b.append(i)}
function draw(){b.replaceChildren();for(const s of H){const [x,y]=s.split(',').map(Number);if(!P.has(s)||drag?.moved&&drag.s===s)dot((x+.5)*c,(y+.5)*c,c*.12,'h');else dot((x+.5)*c,(y+.5)*c,c*.3,'p'+(sel===s?' s':''))}if(drag?.moved)dot(drag.x,drag.y-drag.lift,c*.3,'p s')}
const legal=s=>{const [x,y]=s.split(',').map(Number);return [[1,0],[-1,0],[0,1],[0,-1]].filter(([u,v])=>P.has(k(x+u,y+v))&&H.has(k(x+2*u,y+2*v))&&!P.has(k(x+2*u,y+2*v))).map(([u,v])=>({x:x+2*u,y:y+2*v,m:k(x+u,y+v)}))};
const jump=(s,t)=>{P.delete(s);P.delete(t.m);P.add(k(t.x,t.y));sel=null;jumps++};
const at=e=>{const r=b.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}},cell=p=>k(Math.floor(p.x/c),Math.floor(p.y/c));
b.onpointerdown=e=>{if(!e.isPrimary)return;b.setPointerCapture(e.pointerId);const p=at(e),s=cell(p);drag={s:P.has(s)?s:null,down:s,sx:p.x,sy:p.y,x:p.x,y:p.y,moved:false,lift:e.pointerType==='mouse'?0:30+c*.3}};
b.onpointermove=e=>{if(!drag||!e.isPrimary)return;const p=at(e);drag.x=p.x;drag.y=p.y;if(drag.s&&Math.hypot(p.x-drag.sx,p.y-drag.sy)>=8)drag.moved=true;draw()};
b.onpointerup=e=>{if(!drag||!e.isPrimary)return;const d=drag,p=at(e);drag=null;
if(d.moved&&cell(p)!==d.s){const L=legal(d.s).map(t=>({...t,d:Math.min(Math.hypot(p.x-(t.x+.5)*c,p.y-(t.y+.5)*c),Math.hypot(p.x-(t.x+.5)*c,p.y-d.lift-(t.y+.5)*c))/c})).filter(t=>t.d<=.75).sort((a,b)=>a.d-b.d);if(L[0])jump(d.s,L[0])}
else{const s=d.down,t=sel&&legal(sel).find(t=>k(t.x,t.y)===s);if(t)jump(sel,t);else if(P.has(s))sel=sel===s?null:s}draw()};
b.onpointercancel=()=>{cancels++;drag=null;draw()};
window.info=()=>{const r=b.getBoundingClientRect();return{c,l:r.left,t:r.top,r:r.right,bt:r.bottom,pegs:P.size,sel,cancels,jumps,scroll:[scrollX,scrollY],zoom:visualViewport.scale}};
window.tall=()=>{document.getElementById('f').style.cssText='position:relative;height:1600px'};
</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright'),path=require('path'),fs=require('fs');
const [,,page,devs,data,shots]=process.argv;const {screenCheckContextOptions}=require(devs),games=JSON.parse(fs.readFileSync(data));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const br=await chromium.launch();
const open=async d=>{const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();g.on('pageerror',e=>console.log('pageerror',e.message));await g.goto('file://'+page);return{x,g,t:await x.newCDPSession(g)}};
const send=(o,type,p)=>o.t.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:0}]:[]});
const pos=(i,[x,y])=>({x:i.l+(x+.5)*i.c,y:i.t+(y+.5)*i.c});
const info=o=>o.g.evaluate(()=>info());
const tap=async(o,p,slip=0)=>{await send(o,'touchStart',p);if(slip){await send(o,'touchMove',{x:p.x+slip,y:p.y});await sleep(16)}await send(o,'touchEnd')};
const pull=async(o,a,b,mid)=>{await send(o,'touchStart',a);for(let n=1;n<=6;n++){await send(o,'touchMove',{x:a.x+(b.x-a.x)*n/6,y:a.y+(b.y-a.y)*n/6});await sleep(6)}if(mid)await mid();await send(o,'touchEnd')};
for(const d of ['iphone-6','iphone-16']){const o=await open(d),v=o.g.viewportSize();for(const q of games){
for(const how of ['押す','引く（指を合わせる）','引く（ペグを合わせる）']){await o.g.evaluate(q=>setup(q.holes,q.pegs,'none'),q);const i=await info(o);let n=0;
for(const [a,z] of q.jumps){const A=pos(i,a),Z=pos(i,z);if(how==='押す'){await tap(o,A);await tap(o,Z)}else{if(how.includes('ペグ'))Z.y+=30+i.c*.3;await pull(o,A,Z,shots&&n===3?()=>o.g.screenshot({path:path.join(shots,`${d}-${q.pegs.length}-${how.includes('ペグ')?'peg':'finger'}.png`)}):null)}n++}
const e=await info(o);console.log(d,q.name,how,'間隔',i.c.toFixed(1),'収まる',i.l>=0&&i.t>=100&&i.r<=v.width&&i.bt<=v.height-109,'跳んだ',e.jumps+'/'+q.jumps.length,'残り',e.pegs,'中断',e.cancels,'送り',e.scroll.join(),'拡大',e.zoom)}}await o.x.close()}
console.log('### 引く操作とスクロール（iPhone 6 相当。上下左右へ各2回）');
for(const tall of [false,true])for(const action of ['none','manipulation','pan-y']){const o=await open('iphone-6');if(tall)await o.g.evaluate(()=>tall());const q=games[0];await o.g.evaluate(([q,a])=>setup(q.holes,q.pegs,a),[q,action]);
for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,0],[-1,0],[0,1],[0,-1]]){const i=await info(o),A=pos(i,[3,3]);await pull(o,A,{x:A.x+2*i.c*u,y:A.y+2*i.c*v});await sleep(60)}const e=await info(o);console.log(tall?'送れるページ':'送れないページ',action,'中断',e.cancels+'/8','送り',e.scroll[1].toFixed(0));await o.x.close()}
console.log('### 押す間に指が滑る（iPhone 6 相当、ペグを1つ選ぶ。選べたら○）');
{const o=await open('iphone-6'),q=games[0];const line=[];for(const slip of [0,6,10,16,20,24,28]){await o.g.evaluate(q=>setup(q.holes,q.pegs,'none'),q);const i=await info(o);await tap(o,pos(i,q.pegs[0]),slip);const e=await info(o);line.push(slip+'px '+(e.sel===q.pegs[0].join()?'○':'×')+(e.jumps?'（跳んだ）':''))}console.log(line.join(' / '));await o.x.close()}
await br.close()})();
"""


def cmd_browser(shots: str | None) -> None:
    rng = random.Random(SEED)
    games = []
    for name in ("十字 33穴（7×7）", "菱形 41穴（9×9）", "正方形 8×8（64穴）"):
        holes = SHAPES[name]
        board, jumps = build(holes, round(len(holes) * 0.6), rng)
        games.append({"name": name, "holes": sorted(holes), "pegs": sorted(board), "jumps": jumps})
    devices = Path(__file__).resolve().parents[5] / "scripts/screen-check-devices.cjs"
    root = subprocess.run(["npm", "root", "-g"], check=True, capture_output=True, text=True).stdout.strip()
    with tempfile.TemporaryDirectory() as tmp:
        page, driver, data = Path(tmp) / "page.html", Path(tmp) / "driver.cjs", Path(tmp) / "games.json"
        page.write_text(PAGE, encoding="utf-8")
        driver.write_text(DRIVER, encoding="utf-8")
        data.write_text(json.dumps(games), encoding="utf-8")
        args = ["node", str(driver), str(page), str(devices), str(data)] + ([shots] if shots else [])
        subprocess.run(args, check=True, timeout=300, env={**os.environ, "NODE_PATH": root})


def main() -> None:
    commands = {"layout": cmd_layout, "taps": cmd_taps, "drag": cmd_drag, "edge": cmd_edge, "occlusion": cmd_occlusion, "zoom": cmd_zoom}
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=[*commands, "all", "browser"])
    ap.add_argument("--shots")
    a = ap.parse_args()
    if a.command == "browser":
        cmd_browser(a.shots)
        return
    for name, run in commands.items():
        if a.command in (name, "all"):
            run()


if __name__ == "__main__":
    main()
