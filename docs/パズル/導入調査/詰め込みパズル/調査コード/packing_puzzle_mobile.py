"""詰め込みパズルのスマホ操作の計測。browser と existing のほかは標準ライブラリだけで動く。

  python3 packing_puzzle_mobile.py layout     枠の1マスと、手元の並べ方ごとの縮尺
  python3 packing_puzzle_mobile.py pc         PC での枠の1マスと手元の縮尺
  python3 packing_puzzle_mobile.py shapes     ピースの長さ（回しても収まる四角の一辺）の分布
  python3 packing_puzzle_mobile.py occlusion  指で隠れる割合を、浮かせ方ごとに比べる
  python3 packing_puzzle_mobile.py snap       吸い付き方ごとの、ねらった所に入る割合
  python3 packing_puzzle_mobile.py keys       キーボードで1個置くのに要る矢印の回数
  python3 packing_puzzle_mobile.py html <出力先> <N> <1マスpx> <並べ方 uniform|own> [上限の長さ]
                                              [端末] ブラウザで触る試作の HTML を1つ書く
  python3 packing_puzzle_mobile.py browser <作業用の空のディレクトリ>
                                              試作を Chromium のタッチとマウスで動かす（node と Playwright が要る）
  python3 packing_puzzle_mobile.py existing <アプリの URL> <作業用のディレクトリ>
                                              既存ゲームの盤面のボタンの大きさを測る（同上）

問題は packing_puzzle_alignment.py のランダムな切り分けをそのまま使う。答えが1つかは調べていない（layout と shapes は
`unique` を足すと、答えが1つの問題だけに絞る。layout は `short` を足すと、長いピースを除いた問題とも比べる）。seed は固定。
"""
import json
import math
import random
import statistics
import sys

sys.dont_write_bytecode = True
from packing_puzzle_alignment import dissect, frame, norm, orients, solve  # noqa: E402

SEED = 20261222
# (画面の幅, 高さ)。端末は docs/開発/画面レビュー手順.md。PC は 1280x800。
DEVICES = {"iPhone 16": (393, 659), "iPhone 6": (375, 667)}
# 既存のプレイ画面の外枠: ブランドの帯 28 + 見出し 72 + 下端の面 12
CHROME = 112
MAIN_X = 16  # 枠の左右の余白。画面の端から始まる戻る操作を避ける（箱入り娘の px-4 と同じ）
TRAY_X = 16  # 手元の左右の余白。同じ理由
GAPS = 8 + 12 + 8  # 枠の上・枠と手元の間・手元の下
SLOT_PAD = 6  # 手元の置き場所の中の余白（両側の合計）
MIN_TOUCH = 44
# 枠の一辺 → 取り除くマス数（認識合わせの見本と同じく 1割強）
CUTS = {5: 3, 6: 4, 7: 6, 8: 8, 9: 10, 10: 12}


def extent(piece):
    rows = [r for r, _ in piece]
    cols = [k for _, k in piece]
    return max(max(rows) - min(rows), max(cols) - min(cols)) + 1


def problems(n, count, max_extent=6, unique=False, seed=SEED):
    rng = random.Random(f"{seed}-{n}-{max_extent}")
    found = []
    tried = 0
    while len(found) < count and tried < count * 400:
        tried += 1
        cells = frame(n, n, CUTS[n], rng)
        pieces = dissect(cells, rng, 4, 6)
        if not pieces or max(map(extent, pieces)) > max_extent:
            continue
        if unique:
            solutions, nodes, _ = solve(cells, pieces, 1, 0, cap=20000)
            if nodes > 20000 or len(solutions) != 1:
                continue
        found.append((cells, pieces))
    return found, tried


def percentile(values, p):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(p * len(ordered)))]


# ---- 手元の並べ方。どれも、入る中で最も大きい1マスの大きさ(px)を返す
def tray_uniform(extents, width, height):
    """全部を同じ大きさの四角に置く。回しても周りは動かない。"""
    best = 0
    for columns in range(1, len(extents) + 1):
        rows = math.ceil(len(extents) / columns)
        slot = min(width / columns, height / rows)
        if slot >= MIN_TOUCH:
            best = max(best, (slot - SLOT_PAD) / max(extents))
    return best


def own_rows(extents, width, unit):
    """それぞれの長さに合わせた四角を、長い順に左から詰めた段。"""
    rows, current, used = [], [], 0
    for e in sorted(extents, reverse=True):
        side = max(MIN_TOUCH, e * unit + SLOT_PAD)
        if used + side > width and current:
            rows.append(current)
            current, used = [], 0
        current.append(side)
        used += side
    return rows + [current]


def fits_own(extents, width, height, unit):
    rows = own_rows(extents, width, unit)
    return sum(max(r) for r in rows) <= height and all(sum(r) <= width for r in rows)


def tray_own(extents, width, height):
    """四角の一辺をピースごとの長さに合わせる。回しても周りは動かない。"""
    return next((step / 10 for step in range(399, 19, -1) if fits_own(extents, width, height, step / 10)), 0)


def tray_flow(boxes, width, height):
    """今の向きの外接四角を左から詰める。回す・置くたびに並びが変わる。"""
    for step in range(399, 19, -1):
        unit = step / 10
        x = y = row = 0
        ok = True
        for w, h in sorted(boxes, key=lambda b: -b[1]):
            bw, bh = max(MIN_TOUCH, w * unit + SLOT_PAD), max(MIN_TOUCH, h * unit + SLOT_PAD)
            if x + bw > width:
                x, y, row = 0, y + row, 0
            x, row = x + bw, max(row, bh)
            ok = ok and bw <= width
        if ok and y + row <= height:
            return unit
    return 0


def tray_scroll(extents, width, height, unit_max):
    """横に送る1段。1マスの大きさと、画面何枚分になるか。"""
    unit = min((height - SLOT_PAD) / max(extents), unit_max)
    total = sum(max(MIN_TOUCH, e * unit + SLOT_PAD) for e in extents)
    return unit, total / width


def cmd_layout(unique, short):
    """short を付けると、長さ5以下・4以下のピースだけの問題とも比べる。"""
    for device, (vw, vh) in DEVICES.items():
        body, width, tray_width = vh - CHROME, vw - MAIN_X * 2, vw - TRAY_X * 2
        for n in CUTS:
            for max_extent in (6, 5, 4) if short else (6,):
                found, _ = problems(n, 60 if unique else 200, max_extent, unique)
                if len(found) < 20:
                    print(f"{device} {n}x{n} 長さ≤{max_extent}: 問題が {len(found)} 問しか作れない")
                    continue
                counts = [len(p) for _, p in found]
                cells = sorted({math.floor(width / n), *[c for c in (44, 40, 36, 32) if c * n <= width]}, reverse=True)
                for cell in cells:
                    height = body - GAPS - n * cell
                    if height < MIN_TOUCH:
                        continue
                    rng = random.Random(SEED)
                    uniform, own, flow, scroll, pages = [], [], [], [], []
                    for _, pieces in found:
                        extents = [extent(p) for p in pieces]
                        turned = [rng.choice(orients(p, 1, 0)) for p in pieces]
                        boxes = [(max(k for _, k in p) + 1, max(r for r, _ in p) + 1) for p in turned]
                        uniform.append(tray_uniform(extents, tray_width, height))
                        own.append(tray_own(extents, tray_width, height))
                        flow.append(tray_flow(boxes, tray_width, height))
                        unit, page = tray_scroll(extents, tray_width, height, cell)
                        scroll.append(unit)
                        pages.append(page)

                    def show(values):
                        return f"{percentile(values, .5):4.1f}/{percentile(values, .1):4.1f}/{min(values):4.1f}"

                    print(f"{device} {n}x{n} 長さ≤{max_extent} 個数 {percentile(counts, .5)}(最大{max(counts)}) 1マス{cell} 手元の高さ{height}"
                          f" | 1マスpx 中央/下位1割/最小: 同じ四角 {show(uniform)} 長さ別の四角 {show(own)} 詰めて流す {show(flow)}"
                          f" 横送り {show(scroll)} ({percentile(pages, .5):.1f}画面分)")


def cmd_pc():
    """PC 1280x800。枠と手元を左右に並べる（魔方陣の lg:landscape と同じ組み方）と、上下に並べる。"""
    body = 800 - CHROME
    for n in (5, 8, 9, 10):
        found, _ = problems(n, 200)
        side = min(body - 24, 704) // n * n
        beside, below = [], []
        for _, pieces in found:
            extents = [extent(p) for p in pieces]
            beside.append(tray_own(extents, 1280 - 64 - 32 - side, side))
            below.append(tray_own(extents, 704, body - GAPS - n * (400 // n)))
        print(f"PC {n}x{n} 左右: 枠の1マス {side // n} 手元 {percentile(beside, .5)}/{min(beside)}"
              f" | 上下: 枠の1マス {400 // n} 手元 {percentile(below, .5)}/{min(below)}")


def cmd_shapes(unique):
    for n in CUTS:
        if unique and n > 7:
            continue
        found, tried = problems(n, 60 if unique else 300, 6, unique)
        if not found:
            continue
        pieces = [p for _, ps in found for p in ps]
        dist = {e: sum(extent(p) == e for p in pieces) / len(pieces) for e in range(2, 7)}
        longest = {e: sum(max(map(extent, ps)) == e for _, ps in found) / len(found) for e in range(2, 7)}
        print(f"{n}x{n} {len(found)}問（{tried}回中） ピースの長さ " + " ".join(f"{e}:{100*v:.0f}%" for e, v in dist.items() if v)
              + " | 問題の中で最長 " + " ".join(f"{e}:{100*v:.0f}%" for e, v in longest.items() if v))


# ---- 指で隠れる割合。指は触れた点を中心にした半径 30px の円と、その下へ続く幅 60px の帯とみなす
FINGER_R = 30


def hidden(x, y):
    return x * x + y * y <= FINGER_R ** 2 or (abs(x) <= FINGER_R and y > 0)


def cmd_occlusion():
    found, _ = problems(8, 200)
    rng = random.Random(SEED)
    rules = {
        "浮かせない": lambda gy, rows, c: 0,
        "56px 浮かせる（覆面算と同じ量）": lambda gy, rows, c: 56,
        "下端を指の 12px 上": lambda gy, rows, c: (rows - gy) * c + 12,
        "下端を指の 30px 上": lambda gy, rows, c: (rows - gy) * c + 30,
        "下端を指の 1マス+30px 上": lambda gy, rows, c: (rows - gy) * c + c + 30,
    }
    for cell in (46, 40, 36):
        for name, lift in rules.items():
            own, around, above = [], [], []
            r2 = random.Random(SEED)
            for _, pieces in found:
                for piece in pieces:
                    p = r2.choice(orients(piece, 1, 0))
                    gr, gk = r2.choice(p)
                    gx, gy = gk + r2.random(), gr + r2.random()  # つかんだ点（マス単位）
                    rows = max(r for r, _ in p) + 1
                    up = lift(gy, rows, cell)
                    ring = {(r + a, k + b) for r, k in p for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))} - set(p)

                    def share(cells):
                        total = cover = 0
                        for r, k in cells:
                            for i in range(4):
                                for j in range(4):
                                    x = (k + (i + .5) / 4 - gx) * cell
                                    y = (r + (j + .5) / 4 - gy) * cell - up
                                    total += 1
                                    cover += hidden(x, y)
                        return cover / total

                    own.append(share(p))
                    around.append(share(ring))
                    above.append(up + gy * cell)
            print(f"1マス{cell} {name}: ピース自身 {100*statistics.mean(own):.0f}% / まわり1マス {100*statistics.mean(around):.0f}%"
                  f" / 指からピースの上端まで 中央{percentile(above, .5):.0f} 最大{max(above):.0f}px")


# ---- 吸い付き方
def place(shape, r, k):
    return {(r + a, k + b) for a, b in shape}


def drop(shape, free, r, k, rule):
    """見えているピースの左上 (r, k)（マス単位の小数）から、置く所を決める。置けなければ None"""
    if rule == "round":
        spot = (round(r), round(k))
        return spot if place(shape, *spot) <= free else None
    best = None
    for a in range(math.floor(r) - 1, math.ceil(r) + 2):
        for b in range(math.floor(k) - 1, math.ceil(k) + 2):
            d = math.hypot(a - r, b - k)
            if d <= rule and place(shape, a, b) <= free and (best is None or d < best[0]):
                best = (d, (a, b))
    return best and best[1]


def cmd_snap():
    found, _ = problems(8, 300)
    for cell in (46, 40, 36, 30):
        for sigma in (4, 8, 12):
            line = []
            for rule in ("round", .6, .75, 1.0):
                rng = random.Random(SEED)
                hit = other = back = 0
                wrong_kept = wrong_total = 0
                for cells, pieces in found:
                    for _ in range(5):
                        order = pieces[:]
                        rng.shuffle(order)
                        placed = rng.randrange(len(order))
                        free = cells - set().union(*order[:placed]) if placed else set(cells)
                        target = order[placed]
                        spot = (min(r for r, _ in target), min(k for _, k in target))
                        shape = norm(target)
                        noise = lambda: rng.gauss(0, sigma / cell)
                        got = drop(shape, free, spot[0] + noise(), spot[1] + noise(), rule)
                        hit += got == spot
                        other += got is not None and got != spot
                        back += got is None
                        # 置けない所をねらって離したとき（重なる・はみ出す）
                        a, b = rng.randrange(-1, 8), rng.randrange(-1, 8)
                        e1, e2 = noise(), noise()
                        if not place(shape, a, b) <= free and place(shape, a, b) & free:
                            wrong_total += 1
                            wrong_kept += drop(shape, free, a + e1, b + e2, rule) is not None
                total = hit + other + back
                name = "丸め" if rule == "round" else f"近く{rule}"
                line.append(f"{name}: ねらい通り{100*hit/total:.1f} 隣に入る{100*other/total:.1f} 戻る{100*back/total:.1f} (置けない所→別の所に入る{100*wrong_kept/wrong_total:.0f})")
            print(f"1マス{cell} 揺れσ{sigma}px | " + " | ".join(line))


def cmd_keys():
    for n in (5, 6, 7, 8, 9):
        found, _ = problems(n, 200)
        rng = random.Random(SEED)
        center, last = [], []
        for _, pieces in found:
            order = pieces[:]
            rng.shuffle(order)
            previous = (n // 2, n // 2)
            for p in order:
                spot = (min(r for r, _ in p), min(k for _, k in p))
                h, w = max(r for r, _ in p) - spot[0] + 1, max(k for _, k in p) - spot[1] + 1
                start = ((n - h) // 2, (n - w) // 2)
                center.append(abs(spot[0] - start[0]) + abs(spot[1] - start[1]))
                last.append(abs(spot[0] - min(previous[0], n - h)) + abs(spot[1] - min(previous[1], n - w)))
                previous = spot
        print(f"{n}x{n} 矢印の回数の平均/最大: 枠の真ん中から {statistics.mean(center):.1f}/{max(center)} 直前に置いた所から {statistics.mean(last):.1f}/{max(last)}")


HTML = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#ece7df;font-family:sans-serif}#play{position:fixed;inset:0;overflow:hidden;display:flex;flex-direction:column;align-items:center}
#head{height:100px;flex:none;width:100%;text-align:center;line-height:100px;color:#666}#frame{position:relative;margin-top:8px;flex:none}
.c{position:absolute;box-sizing:border-box;background:#fff;border:1px solid #cfc6b8}.g{background:#bfe3c8!important}.x{background:#f3f3f3}
#tray{position:relative;margin-top:12px;flex:none}.s{position:absolute;outline:1px dashed #0002}.p{position:absolute;pointer-events:none}.p i{position:absolute;box-sizing:border-box;border:1px solid #0003}
#finger{position:fixed;width:60px;height:60px;border-radius:50%;background:#0003;translate:-50% -50%;display:none;pointer-events:none}</style>
<div id="play"><div id="head">見出し</div><div id="frame"></div><div id="tray"></div></div><div id="finger"></div>
<script>
const D=__DATA__;const q=new URLSearchParams(location.search);const TOUCH=q.get("touch")||"none";const SCROLL=q.get("scroll")==="1";
const C=D.cell,U=D.unit,F=document.getElementById("frame"),T=document.getElementById("tray"),fin=document.getElementById("finger");
const log=window.log={rotate:0,back:0,place:0,reject:0,cancel:0,dragstart:0,shift:0};
F.style.cssText+=`width:${D.n*C}px;height:${D.n*C}px;touch-action:${TOUCH}`;
T.style.cssText+=`width:${D.trayWidth}px;height:${D.trayHeight}px;touch-action:${TOUCH};${SCROLL?"overflow-x:auto;overflow-y:hidden":""}`;
if(q.get("page")==="long"){document.getElementById("play").style.position="static";document.body.style.height="2000px"}
const cellAt={};for(const [r,k] of D.cells){const e=document.createElement("div");e.className="c";e.style.cssText=`left:${k*C}px;top:${r*C}px;width:${C}px;height:${C}px`;F.append(e);cellAt[r+","+k]=e}
const rot=s=>{const t=s.map(([r,k])=>[k,-r]),a=Math.min(...t.map(x=>x[0])),b=Math.min(...t.map(x=>x[1]));return t.map(([r,k])=>[r-a,k-b])};
const P=D.pieces.map((p,i)=>({...p,i,at:null,el:null}));
function draw(p,u){p.el.innerHTML="";const h=Math.max(...p.shape.map(x=>x[0]))+1,w=Math.max(...p.shape.map(x=>x[1]))+1;p.h=h;p.w=w;p.el.style.width=w*u+"px";p.el.style.height=h*u+"px";
for(const [r,k] of p.shape){const c=document.createElement("i");c.style.cssText=`left:${k*u}px;top:${r*u}px;width:${u}px;height:${u}px;background:${p.color}`;p.el.append(c)}}
function rest(p){p.el.style.position="absolute";p.el.style.zIndex="";if(p.at){F.append(p.el);draw(p,C);p.el.style.left=p.at[1]*C+"px";p.el.style.top=p.at[0]*C+"px"}
else{T.append(p.el);draw(p,U);const [x,y,s]=p.slot;p.el.style.left=x+(s-p.w*U)/2+"px";p.el.style.top=y+(s-p.h*U)/2+"px"}}
for(const p of P){const s=document.createElement("div");s.className="s";s.dataset.i=p.i;s.style.cssText=`left:${p.slot[0]}px;top:${p.slot[1]}px;width:${p.slot[2]}px;height:${p.slot[2]}px`;T.append(s);p.el=document.createElement("div");p.el.className="p";rest(p)}
const free=(p)=>{const f=new Set(Object.keys(cellAt));for(const o of P)if(o!==p&&o.at)for(const [r,k] of o.shape)f.delete((r+o.at[0])+","+(k+o.at[1]));return f};
const fits=(p,r,k)=>{const f=free(p);return p.shape.every(([a,b])=>f.has((r+a)+","+(k+b)))};
let d=null;const mark=(cells)=>{for(const e of Object.values(cellAt))e.classList.remove("g");for(const c of cells)cellAt[c]?.classList.add("g")};
function find(e){const f=F.getBoundingClientRect(),r=Math.floor((e.clientY-f.top)/C),k=Math.floor((e.clientX-f.left)/C);
const on=P.find(p=>p.at&&p.shape.some(([a,b])=>a+p.at[0]===r&&b+p.at[1]===k));if(on)return on;const t=T.getBoundingClientRect(),x=e.clientX-t.left+T.scrollLeft,y=e.clientY-t.top;
return P.find(p=>!p.at&&x>=p.slot[0]&&x<p.slot[0]+p.slot[2]&&y>=p.slot[1]&&y<p.slot[1]+p.slot[2])}
document.addEventListener("pointerdown",e=>{if(d)return;const p=find(e);if(!p)return;const b=p.el.getBoundingClientRect(),u=p.at?C:U;
d={p,id:e.pointerId,x:e.clientX,y:e.clientY,gx:Math.min(p.w,Math.max(0,(e.clientX-b.left)/u)),gy:Math.min(p.h,Math.max(0,(e.clientY-b.top)/u)),on:false,touch:e.pointerType!=="mouse"};document.documentElement.setPointerCapture?.(e.pointerId)});
document.addEventListener("pointermove",e=>{if(!d||d.id!==e.pointerId)return;if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<8)return;d.on=true;log.dragstart++;document.body.append(d.p.el);draw(d.p,C);d.p.el.style.position="fixed";d.p.el.style.zIndex=9}
if(d.touch&&q.get("finger")==="1"){fin.style.display="block";fin.style.left=e.clientX+"px";fin.style.top=e.clientY+"px"}
const lift=d.touch?(d.p.h-d.gy)*C+30:0;const L=e.clientX-d.gx*C,Y=e.clientY-d.gy*C-lift;d.p.el.style.left=L+"px";d.p.el.style.top=Y+"px";const f=F.getBoundingClientRect();d.r=Math.round((Y-f.top)/C);d.k=Math.round((L-f.left)/C);d.ok=fits(d.p,d.r,d.k);
mark(d.ok?d.p.shape.map(([a,b])=>(a+d.r)+","+(b+d.k)):[])});
function end(e,cancel){if(!d||d.id!==e.pointerId)return;const {p,on,ok,r,k}=d;d=null;mark([]);if(cancel){log.cancel++;rest(p);return}
if(!on){if(p.at){p.at=null;log.back++}else{p.shape=rot(p.shape);log.rotate++}}else if(ok){p.at=[r,k];log.place++}else{p.at=null;log.reject++}rest(p)}
document.addEventListener("pointerup",e=>end(e,false));document.addEventListener("pointercancel",e=>end(e,true));document.addEventListener("contextmenu",e=>e.preventDefault());
window.P=P;window.D=D;
</script>"""


def layout_slots(pieces, n, cell, mode, vw, vh):
    """試作に渡す、手元の1マスの大きさと置き場所 [x, y, 一辺]。"""
    width = vw - TRAY_X * 2
    height = vh - CHROME - GAPS - n * cell
    extents = [extent(p) for p in pieces]
    order = sorted(range(len(pieces)), key=lambda i: -extents[i])
    slots = [None] * len(pieces)
    if mode == "uniform":
        unit = tray_uniform(extents, width, height)
        slot = unit * max(extents) + SLOT_PAD
        per_row = int(width / slot + 1e-6)
        rows = [[slot] * min(per_row, len(pieces) - i) for i in range(0, len(pieces), per_row)]
    else:
        unit = tray_own(extents, width, height)
        rows = own_rows(extents, width, unit)
    index, y = 0, 0
    y = (height - sum(max(r) for r in rows)) / 2
    for row in rows:
        gap = (width - sum(row)) / (len(row) + 1)
        x = gap
        for side in row:
            slots[order[index]] = [round(x, 1), round(y + (max(row) - side) / 2, 1), round(side, 1)]
            x += side + gap
            index += 1
        y += max(row)
    return unit, slots, width, height


def cmd_html(path, n, cell, mode, max_extent, device):
    vw, vh = DEVICES[device]
    found, _ = problems(n, 200, max_extent)
    # 手元の1マスが下位1割になる問題を見本にする（中央より厳しい側）
    def unit_of(problem):
        return layout_slots(problem[1], n, cell, mode, vw, vh)[0]
    cells, pieces = sorted(found, key=unit_of)[len(found) // 10]
    unit, slots, width, height = layout_slots(pieces, n, cell, mode, vw, vh)
    rng = random.Random(SEED)
    colors = [f"hsl({360 * i // len(pieces)} 45% 62%)" for i in range(len(pieces))]
    data = {"n": n, "cell": cell, "unit": unit, "cells": sorted(cells), "trayWidth": width, "trayHeight": height,
            "pieces": [{"shape": rng.choice(orients(p, 1, 0)), "slot": s, "color": c,
                        "answer": norm(p), "answerAt": [min(r for r, _ in p), min(k for _, k in p)]}
                       for p, s, c in zip(pieces, slots, colors)]}
    with open(path, "w") as f:
        f.write(HTML.replace("__DATA__", json.dumps(data)))
    print(f"{device} {n}x{n} 1マス{cell} {mode}: 手元の1マス {unit:.1f}px ピース {len(pieces)}個 置き場所の一辺 {min(s[2] for s in slots)}〜{max(s[2] for s in slots)}px")



# 試作を、タッチのある Chromium で動かす。正しい置き場所へ全部運ぶ・スクロールとの競合・タップの揺れ・マウスを見る
BROWSER_JS = r"""const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||"playwright");const path=require("path");
const url=(f,q="")=>"file://"+path.resolve(f+".html")+"?"+q;
(async()=>{const b=await chromium.launch();
async function open(dev,f,q){const {defaultBrowserType,...o}=devices[dev]||{viewport:{width:1280,height:800}};const c=await b.newContext(o);const p=await c.newPage();const errs=[];p.on("pageerror",e=>errs.push(String(e)));p.on("console",m=>m.type()=="error"&&errs.push(m.text()));await p.goto(url(f,q));p.errs=errs;p.cdp=await c.newCDPSession(p);return p}
const T=(p,type,x,y)=>p.cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type=="touchEnd"?[]:[{x,y}]});
async function swipe(p,x0,y0,x1,y1,n=20,hold){await T(p,"touchStart",x0,y0);for(let i=1;i<=n;i++){await T(p,"touchMove",x0+(x1-x0)*i/n,y0+(y1-y0)*i/n);await p.waitForTimeout(12)}if(hold)await hold();await T(p,"touchEnd")}
const slot=(p,i)=>p.evaluate(i=>{const s=document.querySelectorAll(".s")[i].getBoundingClientRect();return [s.x+s.width/2,s.y+s.height/2]},i);
// 正解の向きまで回す
async function turnTo(p,i){for(let k=0;k<4;k++){const same=await p.evaluate(i=>{const a=P[i].shape.map(String).sort().join("|"),b=D.pieces[i].answer.map(String).sort().join("|");return a==b},i);if(same)return k;const [x,y]=await slot(p,i);await T(p,"touchStart",x,y);await T(p,"touchEnd");await p.waitForTimeout(20)}return -1}
// ピースの左上を枠の (r,k) に重ねる指の位置
const aim=(p,i,x,y,r,k)=>p.evaluate(([i,x,y,r,k])=>{const q=P[i],b=q.el.getBoundingClientRect(),U=D.unit,C=D.cell;const gx=Math.min(q.w,Math.max(0,(x-b.left)/U)),gy=Math.min(q.h,Math.max(0,(y-b.top)/U));const f=document.getElementById("frame").getBoundingClientRect();const lift=(q.h-gy)*C+30;return [f.left+k*C+gx*C,f.top+r*C+gy*C+lift]},[i,x,y,r,k]);
async function solveAll(p,shotAt,name){const n=await p.evaluate(()=>P.length);let maxY=0;for(let i=0;i<n;i++){await turnTo(p,i);const [x,y]=await slot(p,i);const at=await p.evaluate(i=>D.pieces[i].answerAt,i);const [tx,ty]=await aim(p,i,x,y,at[0],at[1]);maxY=Math.max(maxY,ty);await swipe(p,x,y,tx,ty,12,i==shotAt?async()=>{await p.waitForTimeout(50);await p.screenshot({path:name})}:null);await p.waitForTimeout(20)}
return {n,ok:await p.evaluate(()=>P.every((q,i)=>q.at&&q.at.join()==D.pieces[i].answerAt.join())),log:await p.evaluate(()=>({...log})),maxFingerY:Math.round(maxY),scroll:await p.evaluate(()=>[scrollX,scrollY])}}
for(const [d,f] of [["iPhone 16","a"],["iPhone 16","b"],["iPhone 16","c"],["iPhone 6","d"],["iPhone 16","e"],["iPhone 6","f"]]){const p=await open(d,f,"finger=1");await p.screenshot({path:"shot-"+f+".png"});
const box=await p.evaluate(()=>{const t=document.getElementById("tray").getBoundingClientRect();return {bottom:t.bottom,right:t.right,vh:innerHeight,vw:innerWidth}});
console.log(d,f,JSON.stringify(await solveAll(p,4,"drag-"+f+".png")),JSON.stringify(box),p.errs.length)}
// スクロールとの競合: touch-action と、送れるページ・横送りの手元
for(const q of ["touch=none&page=long","touch=auto&page=long","touch=pan-y&page=long","touch=none","touch=auto","touch=pan-x&scroll=1"]){let sum={cancel:0,done:0},sc=0,tl=0;for(let i=0;i<8;i++){const p=await open("iPhone 16","a",q);
if(q.includes("scroll=1"))await p.evaluate(()=>{const s=document.createElement("div");s.style.cssText="position:absolute;left:0;top:0;width:1200px;height:1px";document.getElementById("tray").append(s)});
const [x,y]=await slot(p,i);const dx=[0,0,60,-60,120,-120,150,-150][i],dy=[-250,-300,-250,-250,-120,-120,-60,-60][i];await swipe(p,x,y,Math.max(20,Math.min(370,x+dx)),y+dy);await p.waitForTimeout(60);const l=await p.evaluate(()=>({...log,sy:scrollY,tl:document.getElementById("tray").scrollLeft}));sum.cancel+=l.cancel;sum.done+=l.place+l.reject;sc=Math.max(sc,l.sy);tl=Math.max(tl,l.tl);await p.context().close()}
console.log("scroll",q,JSON.stringify(sum),"ページの送り",sc,"手元の送り",tl)}
// タップ: 揺れ 0/4/7/10px と連打
{const p=await open("iPhone 16","a","");const [x,y]=await slot(p,0);for(const j of [0,4,7,10]){const before=await p.evaluate(()=>({...log}));for(let k=0;k<5;k++){await T(p,"touchStart",x,y);if(j)await T(p,"touchMove",x+j,y);await T(p,"touchEnd")}const a=await p.evaluate(()=>({...log}));console.log("tap 揺れ",j,"回った",a.rotate-before.rotate,"ドラッグ",a.dragstart-before.dragstart,"戻った",a.reject-before.reject)}}
// 置いたピースの上で指が滑ったとき・タップしたとき・置いたピースを動かしたとき
{const p=await open("iPhone 16","a","");const moved={same:0,back:0,other:0};await solveAll(p,-1);
for(const [dx,dy] of [[10,0],[-10,0],[0,10],[0,-10]])for(let i=6;i<11;i++){await p.evaluate(()=>P.forEach((q,j)=>{if(j>=6)q.at=null}));await p.evaluate(i=>{P.forEach((q,j)=>{q.at=(j<6||j===i)?[...D.pieces[j].answerAt]:null;rest(q)})},i);
const [x,y]=await p.evaluate(i=>{const c=P[i].el.querySelector("i").getBoundingClientRect();return [c.x+c.width/2,c.y+c.height/2]},i);await T(p,"touchStart",x,y);await T(p,"touchMove",x+dx,y+dy);await T(p,"touchEnd");
const r=await p.evaluate(i=>P[i].at?(P[i].at.join()==D.pieces[i].answerAt.join()?"same":"other"):"back",i);moved[r]++}
console.log("置いたピースで10px滑る",JSON.stringify(moved));
await p.evaluate(()=>P.forEach((q,j)=>{q.at=[...D.pieces[j].answerAt];rest(q)}));const b0=await p.evaluate(()=>log.back);for(let i=0;i<11;i++){const [x,y]=await p.evaluate(i=>{const c=P[i].el.querySelector("i").getBoundingClientRect();return [c.x+c.width/2,c.y+c.height/2]},i);await T(p,"touchStart",x,y);await T(p,"touchEnd")}console.log("置いたピースのタップで戻った",await p.evaluate(()=>log.back)-b0,"/ 11")}
// マウス
{const p=await open("pc","a","");const [x,y]=await slot(p,0);await p.mouse.click(x,y);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y-200,{steps:10});await p.mouse.up();console.log("mouse",JSON.stringify(await p.evaluate(()=>({...log}))))}
await b.close()})()
"""
# 動いているアプリの各ゲームをレベル5で開き、盤面のボタンの大きさを測る
EXISTING_JS = r"""const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const G="bridges fukumenzan hakoiri-musume hitofude-puzzle ice-floor-maze light-up magic-square minesweeper nanpure parking-jam reflection slide-puzzle solitaire takuzu tsume-shogi water-sort".split(" ");
(async()=>{const b=await chromium.launch();
for(const d of ["iPhone 16","iPhone 6"]){const {defaultBrowserType,...o}=devices[d];
for(const g of G){const c=await b.newContext(o);const p=await c.newPage();
try{await p.goto(process.argv[2]+"/puzzles/"+g,{waitUntil:"load"});
await p.getByRole("tab",{name:/レベル 5/}).click({timeout:20000});await p.getByRole("button",{name:"ランダムに遊ぶ"}).click();
await p.waitForURL(/\/play\//,{timeout:20000});await p.waitForTimeout(1800);
const r=await p.evaluate(()=>{const R=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10).join(",")};
const s=document.querySelector("section");const m=[...document.querySelectorAll("main")].at(-1),f=document.querySelector("footer");
const cnt={};for(const e of (m||s).querySelectorAll("button,[role=button],[role=gridcell]")){const r=e.getBoundingClientRect();const k=(Math.round(r.width*10)/10)+"x"+(Math.round(r.height*10)/10);cnt[k]=(cnt[k]||0)+1}
const pad=m?getComputedStyle(m).padding:"";
return {main:m&&R(m),pad,footer:f&&R(f),btn:Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x.join("*")).join(" ")}});
console.log(d,g,JSON.stringify(r));}catch(e){console.log(d,g,"ERR",String(e).slice(0,150))}
await c.close()}}await b.close()})()
"""


def run_node(script, workdir, *args):
    import os
    import subprocess
    workdir = os.path.abspath(workdir)
    path = os.path.join(workdir, "run.cjs")
    with open(path, "w") as f:
        f.write(script)
    subprocess.run(["node", path, *args], cwd=workdir, check=True)


def cmd_browser(workdir):
    import os
    for name, *spec in (("a", 8, 40, "own", 6, "iPhone 16"), ("b", 8, 45, "uniform", 6, "iPhone 16"),
                        ("c", 9, 36, "own", 6, "iPhone 16"), ("d", 8, 40, "own", 6, "iPhone 6"),
                        ("e", 10, 32, "own", 6, "iPhone 16"), ("f", 9, 36, "own", 6, "iPhone 6")):
        cmd_html(os.path.join(workdir, name + ".html"), *spec)
    run_node(BROWSER_JS, workdir)


if __name__ == "__main__":
    command, args = sys.argv[1], sys.argv[2:]
    if command == "layout":
        cmd_layout("unique" in args, "short" in args)
    elif command == "pc":
        cmd_pc()
    elif command == "shapes":
        cmd_shapes("unique" in args)
    elif command == "occlusion":
        cmd_occlusion()
    elif command == "snap":
        cmd_snap()
    elif command == "keys":
        cmd_keys()
    elif command == "browser":
        cmd_browser(args[0])
    elif command == "existing":
        run_node(EXISTING_JS, args[1], args[0])
    elif command == "html":
        cmd_html(args[0], int(args[1]), int(args[2]), args[3], int(args[4]) if len(args) > 4 else 6,
                 args[5] if len(args) > 5 else "iPhone 16")
