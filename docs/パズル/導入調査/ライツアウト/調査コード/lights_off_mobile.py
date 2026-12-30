"""ライツアウト（lights-off）スマホ操作の調査。標準ライブラリだけ、seed 固定。

    python3 <このファイル> layout    # マスの大きさと、一画面に収まる盤の範囲（クラスからの計算）
    python3 <このファイル> taps      # 押し間違い・同じマスを2回押す・隣のマスを続けて押す
    python3 <このファイル> mispress  # 隣を押したときに、狙いの盤面と違って見えるマスの数
    python3 <このファイル> zoom      # マスの大きさを保って盤を動かすとき、見える割合と動かす回数
    python3 <このファイル> trace     # なぞって続けて押すと、指を置く回数がどれだけ減るか
    python3 <このファイル> all       # 上の全部
    python3 <このファイル> browser [--shots <ディレクトリ>]  # Chromium（node と Playwright が要る）

前提（rem は 16px）
- 端末は docs/開発/画面レビュー手順.md のスマートフォン2つと PC。大きさは Playwright の端末定義で確かめた。
- 縦: ブランドの帯 28、見出し 72、main、下の帯（pt-5.5 22 + 48 + pb-play-controls 27 = 97）、BrowserBottomSurface 12。
- 横: main px-3（12px ずつ）。タクズ・美術館・テントと木と同じ。
- 指のぶれは、マスの真ん中を狙い、x・y に独立な正規分布 σ4 / 6 / 8px（既存の導入調査と同じ仮定。人の実測ではない）。
"""

from __future__ import annotations

import argparse
import math
import os
import random
import statistics
import subprocess
import tempfile
from pathlib import Path

SEED = 20261227
DEVICES = {"iPhone 6 相当": (375, 667), "iPhone 16 相当": (393, 659), "参考 320×568": (320, 568), "PC": (1280, 800)}
PHONES = list(DEVICES)[:2]
FOOT_BUTTON = 97
FOOT_NONE = 27


def table(head: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for row in rows:
        print("| " + " | ".join(str(c) for c in row) + " |")
    print()


# ---------------------------------------------------------------- 大きさ


def area(device: str, foot: int = FOOT_BUTTON, px: int = 12) -> tuple[float, float]:
    w, h = DEVICES[device]
    return min(w - 2 * px, 42 * 16), h - 28 - 72 - 12 - foot


def cell_px(device: str, cols: int, rows: int, foot: int = FOOT_BUTTON, px: int = 12) -> float:
    w, h = area(device, foot, px)
    return min(w / cols, h / rows)


def cmd_layout() -> None:
    print("## 盤に使える広さ（幅×高さ px）。帯あり = 盤の下にボタンを1つ置く / 帯なし = 見出しのメニューだけ")
    table(["端末", "帯あり", "帯なし"], [[d, "%d×%d" % area(d), "%d×%d" % area(d, FOOT_NONE)] for d in DEVICES])
    print("## 正方形のマス px（帯あり。幅で決まるか高さで決まるか）")
    rows = []
    for n in range(3, 15):
        line: list[object] = [f"{n}×{n}"]
        for d in DEVICES:
            w, h = area(d)
            line.append(f"{cell_px(d, n, n):.1f}{'' if w <= h else '（高さ）'}")
        rows.append(line)
    table(["盤"] + list(DEVICES), rows)
    print("## マスの大きさの目安ごとの上限（帯あり / 帯なし）。正方形の一辺と、その列数のまま入る行数。2端末の両方で保てる値")
    rows = []
    for limit in (48, 44, 40, 36, 32, 28):
        line = [limit]
        for foot in (FOOT_BUTTON, FOOT_NONE):
            n = max(k for k in range(2, 20) if all(cell_px(d, k, k, foot) >= limit for d in PHONES))
            m = max(r for r in range(n, 30) if all(cell_px(d, n, r, foot) >= limit for d in PHONES))
            line.append(f"{n}×{n}、縦長 {n}列×{m}行")
        rows.append(line)
    table(["マス px 以上", "帯あり", "帯なし"], rows)
    print("## 長方形のマス px（帯あり）")
    table(
        ["列×行"] + PHONES + ["PC"],
        [[f"{c}×{r}"] + [f"{cell_px(d, c, r):.1f}" for d in PHONES + ["PC"]] for c, r in ((4, 5), (5, 6), (5, 7), (6, 7), (6, 8), (7, 8), (7, 9), (8, 9), (8, 10), (9, 10), (9, 11), (7, 5), (8, 6))],
    )
    print("## 押せる所の比べ（今のクラスから計算、同じ px-3 か実際の余白）")

    def side(d: str, px: int) -> float:
        return area(d, FOOT_BUTTON, px)[0]

    rows = []
    for d in PHONES:
        rows.append([
            d,
            f"{(side(d, 14)) / 5:.1f} / {side(d, 14) / 4:.1f}",
            f"{side(d, 12) / (8 + 2 * 0.26):.1f}",
            f"{side(d, 12) / 10:.1f}",
            f"{side(d, 16) / 12:.1f}",
            f"{min(side(d, 24) / 12, (DEVICES[d][1] - 112 + 20 - 27 - 72) / 16):.1f}",
        ])
    table(["端末", "スライド 5×5 / 4×4", "タクズ 8×8", "美術館 10×10", "ぬりかべ 12×12", "マインスイーパー 16行×12列"], rows)
    print("見出しの戻る・メニューは 40px、丸いボタンは見た目 48px・押せる範囲 64px（どちらも部品のクラス）")
    print()
    print("## 指で隠れる割合（仮定: 指は幅44px で、押した所の上 22px から下を隠す）。押している間、左右のマスが隠れる割合と、上のマスが隠れる割合")
    rows = []
    for c in (70, 58, 50, 44, 40, 36, 32, 28):
        hidden = max(0.0, 22 - c / 2) / c
        rows.append([c, f"{hidden:.0%}", f"{hidden * min(1, 44 / c):.0%}"])
    table(["マス px", "左右のマス", "上のマス"], rows)


# ---------------------------------------------------------------- 押し間違い


def inside(c: float, s: float) -> float:
    return math.erf(c / 2 / s / math.sqrt(2)) ** 2


def cmd_taps(trials: int = 60000) -> None:
    print("## 真ん中を狙って、狙ったマスに入る割合と、12回・20回押して1度も間違えない割合")
    rows = []
    for c in (28, 32, 36, 39, 40, 44, 50, 58, 70):
        line: list[object] = [c]
        for s in (4, 6, 8):
            p = inside(c, s)
            line.append(f"{p:.2%}（{p**12:.0%} / {p**20:.0%}）")
        rows.append(line)
    table(["マス px", "σ4", "σ6", "σ8"], rows)

    print("## 続けて押す（σ8、300ms 以内と仮定）。そのまま = 触れたマスを押す / 12px = 前に触れた所から 12px 以内なら同じマスとみなす（ループパズルの決まり）")
    rng = random.Random(SEED)
    rows = []
    for c in (36, 40, 44, 50, 58, 70):
        same_plain = same_rule = near_plain = near_rule = 0
        for _ in range(trials):
            x1, y1, x2, y2 = (rng.gauss(0, 8) for _ in range(4))
            if max(abs(x1), abs(y1)) > c / 2:
                continue_first = False
            else:
                continue_first = True
            hit = max(abs(x2), abs(y2)) <= c / 2
            near = math.hypot(x2 - x1, y2 - y1) <= 12
            same_plain += continue_first and hit
            same_rule += continue_first and (hit or near)
            # 右隣を狙う。前に触れた所からの距離は c だけ離れる
            near2 = math.hypot(x2 + c - x1, y2 - y1) <= 12
            near_plain += continue_first and hit
            near_rule += continue_first and hit and not near2
        rows.append([c] + [f"{v / trials:.2%}" for v in (same_plain, same_rule, near_plain, near_rule)])
    table(["マス px", "同じマスを2回: そのまま", "同: 12px", "隣のマスを続けて: そのまま", "同: 12px"], rows)

    print("## 押して離すまでに指が動き、マスの外で離して「押さなかった」ことになる割合（σ8 で押し、動きは x・y に σ3px と仮定）")
    rows = []
    for c in (36, 40, 44, 50, 58, 70):
        lost = ok = 0
        for _ in range(trials):
            x, y = rng.gauss(0, 8), rng.gauss(0, 8)
            if max(abs(x), abs(y)) > c / 2:
                continue
            ok += 1
            lost += max(abs(x + rng.gauss(0, 3)), abs(y + rng.gauss(0, 3))) > c / 2
        rows.append([c, f"{lost / ok:.2%}"])
    table(["マス px", "割合"], rows)


# ---------------------------------------------------------------- 押し間違いの見え方


def plus(cols: int, rows: int, i: int) -> int:
    x, y = i % cols, i // cols
    m = 1 << i
    if x:
        m |= 1 << (i - 1)
    if x < cols - 1:
        m |= 1 << (i + 1)
    if y:
        m |= 1 << (i - cols)
    if y < rows - 1:
        m |= 1 << (i + cols)
    return m


def cmd_mispress() -> None:
    print("## 狙い A の隣 B を押した。変わったマスの数と、狙いどおりの盤面と比べて明かりが違うマスの数。全部の組の数え上げ")
    rows = []
    for n in (5, 6, 7, 8, 10):
        for label, offs in (("上下左右の隣", ((1, 0), (-1, 0), (0, 1), (0, -1))), ("斜めの隣", ((1, 1), (-1, 1), (1, -1), (-1, -1)))):
            changed, wrong, aim = [], [], []
            for a in range(n * n):
                for dx, dy in offs:
                    x, y = a % n + dx, a // n + dy
                    if 0 <= x < n and 0 <= y < n:
                        pa, pb = plus(n, n, a), plus(n, n, y * n + x)
                        changed.append(pb.bit_count())
                        wrong.append((pa ^ pb).bit_count())
                        aim.append(pb >> a & 1)
            rows.append([f"{n}×{n}", label, f"{statistics.mean(changed):.1f}", f"{min(wrong)}〜{max(wrong)}（平均 {statistics.mean(wrong):.1f}）", f"{statistics.mean(aim):.0%}"])
    table(["盤", "押した所", "変わるマス", "狙いと違うマス", "狙ったマスの明かりは狙いどおりに変わる割合"], rows)


# ---------------------------------------------------------------- 答えの作り方（比較の条件。採用の値ではない）


def null_space(n: int) -> list[int]:
    rows = [(plus(n, n, i), 1 << i) for i in range(n * n)]
    basis: list[tuple[int, int]] = []
    null = []
    for v, c in rows:
        for bv, bc in basis:
            if v ^ bv < v:
                v, c = v ^ bv, c ^ bc
        if v:
            basis.append((v, c))
            basis.sort(reverse=True)
        else:
            null.append(c)
    out = [0]
    for v in null:
        out += [o ^ v for o in out]
    return out


def answer(n: int, k: int, near: float, rng: random.Random) -> list[int]:
    got = [rng.randrange(n * n)]
    while len(got) < k:
        if rng.random() < near:
            a = rng.choice(got)
            m = plus(n, n, a) ^ (1 << a)
            i = rng.choice([j for j in range(n * n) if m >> j & 1])
        else:
            i = rng.randrange(n * n)
        if i not in got:
            got.append(i)
    return got


def smallest(n: int, cells: list[int], nulls: list[int]) -> list[int]:
    v = sum(1 << i for i in cells)
    best = min((v ^ z for z in nulls), key=lambda m: m.bit_count())
    return [i for i in range(n * n) if best >> i & 1]


# ---------------------------------------------------------------- なぞり


def min_strokes(n: int, cells: list[int]) -> int:
    """上下左右に続くマスを、同じマスを2度通らずになぞるときの、最少の本数。"""
    k = len(cells)
    adj = [[j for j in range(k) if j != i and plus(n, n, cells[i]) >> cells[j] & 1] for i in range(k)]
    full = (1 << k) - 1
    dp: list[dict[int, int]] = [{} for _ in range(full + 1)]
    for i in range(k):
        dp[1 << i][i] = 1
    for m in range(1, full + 1):
        if not dp[m]:
            continue
        base = min(dp[m].values())
        for last, v in dp[m].items():
            for j in adj[last]:
                if not m >> j & 1:
                    t = dp[m | 1 << j]
                    t[j] = min(t.get(j, 99), v)
        for j in range(k):
            if not m >> j & 1:
                t = dp[m | 1 << j]
                t[j] = min(t.get(j, 99), base + 1)
    return min(dp[full].values())


def cmd_trace(boards: int = 150) -> None:
    rng = random.Random(SEED)
    print(f"## 最少の答えを、押す回数と、なぞりで続けたときに指を置く最少の回数（{boards}問の平均。答えを全部知っている人の下限）")
    print("散らばる = 押すマスを乱数で選ぶ / 固まる = 7割を前に選んだマスの隣から選ぶ")
    rows = []
    for n, k in ((5, 5), (5, 8), (6, 8), (7, 10), (8, 12)):
        nulls = null_space(n)
        for label, near in (("散らばる", 0.0), ("固まる", 0.7)):
            taps, strokes, single = [], [], []
            for _ in range(boards):
                cells = smallest(n, answer(n, k, near, rng), nulls)
                if not cells:
                    continue
                taps.append(len(cells))
                strokes.append(min_strokes(n, cells))
                single.append(sum(not any(plus(n, n, a) >> b & 1 for b in cells if b != a) for a in cells))
            rows.append([f"{n}×{n}", k, label, f"{statistics.mean(taps):.1f}", f"{statistics.mean(strokes):.1f}", f"{sum(single) / sum(taps):.0%}"])
    table(["盤", "作るとき押した数", "選び方", "押す回数", "なぞりで指を置く回数", "隣が答えでないマスの割合"], rows)
    print("## 上の段から順に消す手順で、横に続けて押せる所。乱数で押して作った盤（各マス 1/2）")
    rows = []
    for n in (5, 6, 7, 8):
        t = r = 0
        for _ in range(1000):
            lit = 0
            for i in range(n * n):
                if rng.random() < 0.5:
                    lit ^= plus(n, n, i)
            for y in range(1, n):
                press = [x for x in range(n) if lit >> ((y - 1) * n + x) & 1]
                t += len(press)
                r += sum(x - 1 not in press for x in press)
                for x in press:
                    lit ^= plus(n, n, y * n + x)
        rows.append([f"{n}×{n}", f"{t / 1000:.1f}", f"{r / 1000:.1f}"])
    table(["盤", "押す回数", "横になぞるときに指を置く回数"], rows)
    print("## まっすぐ3マスをなぞって、狙った3マスだけが押される割合（1本の横ずれ σ、点ごとのぶれなし、始点と終点のぶれは σ。2万回）")
    rows = []
    for c in (36, 40, 44, 50, 58, 70):
        line: list[object] = [c]
        for s in (4, 8):
            ok = 0
            for _ in range(20000):
                y, a, b = rng.gauss(0, s), rng.gauss(0, s), rng.gauss(0, s)
                ok += abs(y) <= c / 2 and abs(a) <= c / 2 and abs(b) <= c / 2
            line.append(f"{ok / 20000:.1%}")
        rows.append(line)
    table(["マス px", "σ4", "σ8"], rows)


# ---------------------------------------------------------------- 盤を動かす


def cmd_zoom(boards: int = 400) -> None:
    rng = random.Random(SEED)
    print(f"## マスの大きさを保って盤を動かす（iPhone 6 相当、帯あり、{boards}問）。押すマスと、変わるマスが全部見えていなければ1回動かす。押す順は上の行から")
    rows = []
    w, h = area("iPhone 6 相当")
    for n in (9, 10, 12, 14):
        for c in (44, 50):
            vc, vr = min(n, int(w // c)), min(n, int(h // c))
            moves = []
            for _ in range(boards):
                cells = sorted(rng.sample(range(n * n), n * n // 5))
                ox = oy = 0
                m = 0
                for i in cells:
                    x, y = i % n, i // n
                    x0, x1, y0, y1 = max(0, x - 1), min(n - 1, x + 1), max(0, y - 1), min(n - 1, y + 1)
                    nx = min(max(ox, x1 - vc + 1), x0)
                    ny = min(max(oy, y1 - vr + 1), y0)
                    m += (nx, ny) != (ox, oy)
                    ox, oy = nx, ny
                moves.append(m)
            seen = min(1, w / c / n) * min(1, h / c / n)
            rows.append([f"{n}×{n}", c, f"{cell_px('iPhone 6 相当', n, n):.1f}", f"{seen:.0%}", n * n // 5, f"{statistics.median(moves):g}（最大 {max(moves)}）"])
    table(["盤", "保つマス px", "全体を見せたときのマス px", "見える割合", "押す回数", "動かす回数の中央値"], rows)


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
*{box-sizing:border-box;margin:0}body{font-family:ui-sans-serif,system-ui,sans-serif}button{border:0;padding:0;background:none;font:inherit}
#f{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#cfd6e6}
#a{height:28px;flex:none}#h{height:72px;flex:none;display:grid;grid-template-columns:3rem 1fr 3rem;padding:8px 12px 0;text-align:center}
#t{font-size:14px;line-height:20px;font-weight:600}#m{margin-top:4px;display:inline-flex;gap:16px;font-size:12px;line-height:16px;font-weight:500;white-space:nowrap}
#h>button{width:36px;height:36px;border-radius:50%;background:#3d4a6b;margin:2px}
main{flex:1;min-height:0;padding:0 12px;display:flex;align-items:center;justify-content:center}
#b{display:grid;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
#b button{position:relative;outline:.67px solid #3d4a6b88;background:#8e9bbd}#b button.on{background:#fffefb}#b button.dot::after{content:"";position:absolute;left:50%;top:50%;width:22%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:#2b56c0}
footer{height:97px;flex:none;padding-top:22px;text-align:center}#r{width:48px;height:48px;border-radius:50%;background:#fffefb}#z{height:12px;flex:none}
</style><div id="f"><div id="a"></div><div id="h"><button></button><div id="c"><div id="t">ライツアウト</div><div id="m"><span>押した 12</span><span>最少 12か所</span><span>時間 10:23</span></div></div><button></button></div><main><div id="b"></div></main><footer><button id="r">↺</button></footer><div id="z"></div></div>
<script>
const q=new URLSearchParams(location.search),C=+q.get('c'),R=+q.get('r'),mode=q.get('mode')||'touch',b=document.getElementById('b');
const cell=Math.min(Math.min(innerWidth-24,672)/C,(innerHeight-209)/R);b.style.gridTemplateColumns=`repeat(${C},${cell}px)`;b.style.gridTemplateRows=`repeat(${R},${cell}px)`;
window.log=[];const on=new Set,dot=new Set,els=[];
const press=i=>{log.push(i);const x=i%C,y=Math.floor(i/C);for(const [u,v] of [[x,y],[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&u<C&&v>=0&&v<R){const j=v*C+u;on.has(j)?on.delete(j):on.add(j);els[j].classList.toggle('on')}dot.has(i)?dot.delete(i):dot.add(i);els[i].classList.toggle('dot')};
// 下の2つは frontend/src/components/touch-tap.ts の useTouchTap と useOverlappingTouchTap を写したもの
let last=null;const held=new Map,inside=(e,el)=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom};
const stale=e=>e.detail!==0&&last!==null&&e.timeStamp-last<700;
const fire=id=>{const t=held.get(id);held.delete(id);if(t)t()};
for(let i=0;i<C*R;i++){const el=document.createElement('button');els.push(el);b.append(el);
if(mode==='click')el.addEventListener('click',()=>press(i));
if(mode==='touch'){el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'||!e.isPrimary||!inside(e,el))return;last=e.timeStamp;press(i)});el.addEventListener('click',e=>{if(!stale(e))press(i)})}
if(mode==='overlap'){el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;for(const id of [...held.keys()])fire(id);held.set(e.pointerId,()=>press(i))});
el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;last=e.timeStamp;inside(e,el)?fire(e.pointerId):held.delete(e.pointerId)});el.addEventListener('pointercancel',e=>held.delete(e.pointerId));el.addEventListener('click',e=>{if(!stale(e))press(i)})}}
window.misdirect=(a,z)=>{for(const i of [a,z]){const r=els[i].getBoundingClientRect(),o={bubbles:true,pointerType:'touch',isPrimary:true,pointerId:9,clientX:r.x+5,clientY:r.y+5};els[i].dispatchEvent(new PointerEvent('pointerdown',o));els[i].dispatchEvent(new PointerEvent('pointerup',o));els[a].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))}};
window.info=()=>{const B=b.getBoundingClientRect(),U=document.getElementById('r').getBoundingClientRect(),M=document.getElementById('m').getBoundingClientRect(),W=document.getElementById('c').getBoundingClientRect();return{cell,l:B.left,t:B.top,r:B.right,bt:B.bottom,ub:U.bottom,m:M.width,w:W.width,z:visualViewport.scale,s:[scrollX,scrollY]}};
</script>"""

DRIVER = r"""
const {chromium,devices}=require('playwright');const path=require('path');
const [,,page,devs,shots]=process.argv;const {screenCheckContextOptions}=require(devs);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const br=await chromium.launch();
const open=async(d,c,r,mode)=>{const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();g.on('pageerror',e=>console.log('pageerror',e.message));await g.goto(`file://${page}?c=${c}&r=${r}&mode=${mode}`);const i=await g.evaluate(()=>info());return{x,g,i,c:d==='pc'?null:await x.newCDPSession(g),at:k=>({x:i.l+(k%c+.5)*i.cell,y:i.t+(Math.floor(k/c)+.5)*i.cell})}};
const send=(o,type,touchPoints)=>o.c.send('Input.dispatchTouchEvent',{type,touchPoints});
const tap=async(o,k,hold=20,gap=40)=>{await send(o,'touchStart',[{...o.at(k),id:0}]);await sleep(hold);await send(o,'touchEnd',[]);await sleep(gap)};
console.log('### 寸法');
for(const [d,list] of [['iphone-6',[[5,5],[7,7],[8,8],[8,10],[9,9],[10,10],[12,12]]],['iphone-16',[[5,5],[7,7],[8,8],[8,10],[9,9],[10,10],[12,12]]],['pc',[[5,5],[8,8],[8,10]]]])for(const [c,r] of list){const o=await open(d,c,r,'touch'),i=o.i,v=o.g.viewportSize();
console.log(d,`${c}x${r}`,'マス',i.cell.toFixed(1),'盤',[i.l,i.t,i.r,i.bt].map(x=>x.toFixed(1)).join(','),'ボタン下端',i.ub,'見出しの字',i.m.toFixed(0)+'/'+i.w,'収まる',i.l>=0&&i.t>=100&&i.r<=v.width&&i.ub<=v.height&&i.bt<=v.height-109);
if(shots&&d==='iphone-6'){await o.g.evaluate(([c,r])=>{for(const p of [c+1,c+2,2*c+3])press(p)},[c,r]);await o.g.screenshot({path:path.join(shots,`${d}-${c}x${r}.png`)})}await o.x.close()}
console.log('### タッチ（iPhone 6 相当、8x8）。続く数字は受けた順のマス番号');
for(const mode of ['click','touch','overlap']){let o=await open('iphone-6',8,8,mode);
for(const k of [9,10,11,19,18,17])await tap(o,k);await sleep(400);console.log(mode,'隣を60msごとに 9,10,11,19,18,17:',(await o.g.evaluate(()=>log)).join());
await o.g.evaluate(()=>{log.length=0});await sleep(800);await tap(o,20);await tap(o,20);await sleep(400);let i=await o.g.evaluate(()=>info());console.log(mode,'同じマス20を60msで2回:',(await o.g.evaluate(()=>log)).join(),'拡大率',i.z);
await o.g.evaluate(()=>{log.length=0});await sleep(800);const A={...o.at(27),id:0},B={...o.at(28),id:1};await send(o,'touchStart',[A]);await sleep(30);await send(o,'touchStart',[A,B]);await sleep(30);await send(o,'touchEnd',[B]);await sleep(30);await send(o,'touchEnd',[]);await sleep(400);console.log(mode,'27を離す前に28を押す:',(await o.g.evaluate(()=>log)).join()||'なし');
await o.g.evaluate(()=>{log.length=0});await sleep(800);const p=o.at(35),e=o.i.cell/2;for(const [n,from,to] of [['縁の3px内から8px外へずれて離す',e-3,e+8],['中で6px動いて離す',0,6]]){await send(o,'touchStart',[{x:p.x+from,y:p.y,id:0}]);await send(o,'touchMove',[{x:p.x+to,y:p.y,id:0}]);await sleep(20);await send(o,'touchEnd',[]);await sleep(800);console.log(mode,n+':',(await o.g.evaluate(()=>log.splice(0))).join()||'なし')}
await send(o,'touchStart',[{...o.at(10),id:0}]);for(let k=1;k<=12;k++){await send(o,'touchMove',[{x:o.at(10).x,y:o.at(10).y+k*18,id:0}]);await sleep(16)}await send(o,'touchEnd',[]);await sleep(300);i=await o.g.evaluate(()=>info());console.log(mode,'盤の上を縦に216px動かす: 押したマス',(await o.g.evaluate(()=>log.splice(0))).join()||'なし','ページの動き',i.s.join(),'拡大率',i.z);
await o.g.evaluate(()=>misdirect(36,37));console.log(mode,'2回目の click が1回目の位置へ届く（iOS の記録を模した合成イベント。36→37）:',(await o.g.evaluate(()=>log)).join());await o.x.close()}
console.log('### キーボードとマウス（PC、8x8）');
const o=await open('pc',8,8,'touch');await o.g.locator('#b button').nth(9).focus();
for(const key of ['Enter','Space']){await o.g.keyboard.down(key);for(let k=0;k<5;k++)await o.g.keyboard.down(key);await o.g.keyboard.up(key);console.log(key,'を押し続ける（くり返し5回）: 押した回数',await o.g.evaluate(()=>log.splice(0).length))}
for(let k=0;k<3;k++){await o.g.mouse.click(o.at(20+k).x,o.at(20+k).y)}console.log('隣をマウスで続けて 20,21,22:',(await o.g.evaluate(()=>log.splice(0))).join());
await o.g.mouse.click(o.at(20).x,o.at(20).y,{button:'right'});console.log('右クリック: 押した回数',await o.g.evaluate(()=>log.length));
await br.close()})();
"""


def cmd_browser(shots: str | None) -> None:
    devices = Path(__file__).resolve().parents[5] / "scripts/screen-check-devices.cjs"
    root = subprocess.run(["npm", "root", "-g"], check=True, capture_output=True, text=True).stdout.strip()
    with tempfile.TemporaryDirectory() as tmp:
        page, driver = Path(tmp) / "page.html", Path(tmp) / "driver.cjs"
        page.write_text(PAGE, encoding="utf-8")
        driver.write_text(DRIVER, encoding="utf-8")
        args = ["node", str(driver), str(page), str(devices)] + ([shots] if shots else [])
        subprocess.run(args, check=True, timeout=300, env={**os.environ, "NODE_PATH": root})


def main() -> None:
    commands = {"layout": cmd_layout, "taps": cmd_taps, "mispress": cmd_mispress, "zoom": cmd_zoom, "trace": cmd_trace}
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
