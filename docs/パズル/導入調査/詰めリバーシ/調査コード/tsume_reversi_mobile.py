"""詰めリバーシ（tsume-reversi）スマホ操作の調査。標準ライブラリだけ、seed 固定。

    python3 <このファイル> layout   # マスの大きさと、盤のほかに使える縦の余り（画面のクラスからの計算）
    python3 <このファイル> taps     # 押し間違いで、狙いと違う所に石が置かれる割合
    python3 <このファイル> pan      # マスの大きさを保って盤を横に動かすとき、見える割合と動かす回数
    python3 <このファイル> all      # 上の全部
    python3 <このファイル> browser [--shots <ディレクトリ>]  # 仮のページを Chromium で操作する（node と Playwright が要る）
    python3 <このファイル> app --url <開発サーバーの URL>      # 既存ゲームの押す所を Chromium で測る（同上）

前提（rem は 16px）
- 縦: ブランドの帯 28、見出し 72、main、盤の下の帯（22 + 待った 48 + 27 = 97）、下端の面 12。横: main の左右に 12px ずつ。
- 指のぶれは、マスの真ん中を狙い、x・y に独立な正規分布 σ4 / 6 / 8px と仮定する（既存の導入調査と同じ。人の実測ではない）。
- 局面は、中央の4石から両者が乱数で打ち進めた終盤。製品の問題ではない。6×6 だけ、解ける局面に絞ったものとも比べる。
"""

from __future__ import annotations

import argparse
import math
import os
import random
import statistics
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path

SEED = 20270102
DEVICES = {"iPhone 6 相当": (375, 667), "iPhone 16 相当": (393, 659), "PC": (1280, 800), "参考 320×568": (320, 568)}
PHONES = ("iPhone 6 相当", "iPhone 16 相当")
SIZES = range(4, 11)


def table(head: list[str], rows: list[list[object]]) -> None:
    print("| " + " | ".join(head) + " |")
    print("|" + "---|" * len(head))
    for row in rows:
        print("| " + " | ".join(str(c) for c in row) + " |")
    print()


def area(device: str) -> tuple[int, int]:
    w, h = DEVICES[device]
    return min(w - 24, 672), h - 28 - 72 - 97 - 12


def cell_px(device: str, n: int) -> float:
    return min(area(device)) / n


def cmd_layout() -> None:
    print("## 盤に使える広さ（幅×高さ）と、正方形の盤を置いた後に残る縦の長さ")
    table(["端末", "広さ", "縦の余り"], [[d, "%d×%d" % area(d), max(0, area(d)[1] - area(d)[0])] for d in DEVICES])
    print("## マスの大きさ px")
    table(["盤"] + list(DEVICES), [[f"{n}×{n}"] + [f"{cell_px(d, n):.1f}" for d in DEVICES] for n in SIZES])
    print("## 指で隠れる割合（仮定: 幅44px の指が、押した所の 22px 上から下を隠す）。上のマス、左右のマス")
    rows = []
    for n in SIZES:
        c = cell_px(PHONES[0], n)
        side = max(0.0, 22 - c / 2) / c
        rows.append([f"{n}×{n}", f"{c:.1f}", f"{side * min(1, 44 / c):.0%}", f"{side:.0%}"])
    table(["盤", "iPhone 6 相当のマス", "上", "左右"], rows)


# ---------------------------------------------------------------- リバーシ


class Rule:
    def __init__(self, n: int) -> None:
        self.n = n
        self.full = (1 << n * n) - 1
        self.rays = [
            [
                [(y + dy * k) * n + x + dx * k for k in range(1, n) if 0 <= y + dy * k < n and 0 <= x + dx * k < n]
                for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dx or dy
            ]
            for y in range(n) for x in range(n)
        ]

    def moves(self, me: int, op: int) -> dict[int, int]:
        """置けるマス → 返る石。"""
        out = {}
        empty = self.full & ~(me | op)
        while empty:
            i = (empty & -empty).bit_length() - 1
            empty &= empty - 1
            flip = 0
            for ray in self.rays[i]:
                run = 0
                for j in ray:
                    if op >> j & 1:
                        run |= 1 << j
                    else:
                        if me >> j & 1:
                            flip |= run
                        break
            if flip:
                out[i] = flip
        return out


def solvable(rule: Rule, b: int, w: int, limit: int = 20000) -> bool:
    """白がどう打っても、黒が白を全滅できるか。調べきれなければ False。"""
    count = 0

    @lru_cache(None)
    def black(b: int, w: int) -> bool:
        nonlocal count
        count += 1
        if not w:
            return True
        if count > limit:
            return False
        ms = rule.moves(b, w)
        if not ms:
            return bool(rule.moves(w, b)) and white(b, w)
        return any(white(b | f | 1 << i, w & ~f) for i, f in ms.items())

    @lru_cache(None)
    def white(b: int, w: int) -> bool:
        if not w:
            return True
        ms = rule.moves(w, b)
        if not ms:
            return bool(rule.moves(b, w)) and black(b, w)
        return all(black(b & ~f, w | f | 1 << i) for i, f in ms.items())

    return black(b, w)


def endings(n: int, count: int, empties: int, rng: random.Random, solved: bool = False) -> list[list[tuple[dict[int, int], int, int]]]:
    """残り empties マス以下になった黒番から終局まで。1局は、黒番ごとの（置ける所と返る石, 打った所, 白の応手で変わった石）の列。"""
    rule, games = Rule(n), []
    while len(games) < count:
        h = n // 2
        b = 1 << (h - 1) * n + h | 1 << h * n + h - 1
        w = 1 << (h - 1) * n + h - 1 | 1 << h * n + h
        turn_b, passes, log = True, 0, []
        ok = not solved
        while passes < 2 and b and w:
            me, op = (b, w) if turn_b else (w, b)
            ms = rule.moves(me, op)
            if not ms:
                passes, turn_b = passes + 1, not turn_b
                continue
            passes = 0
            left = (rule.full & ~(b | w)).bit_count()
            if turn_b and left <= empties and not ok:
                ok = len(ms) >= 2 and solvable(rule, b, w)
                if not ok and left < 4:
                    break
            i = rng.choice(list(ms))
            if turn_b:
                if left <= empties and ok:
                    log.append([ms, i, 0])
                b, w = b | ms[i] | 1 << i, w & ~ms[i]
            else:
                if log:
                    log[-1][2] |= ms[i] | 1 << i
                w, b = w | ms[i] | 1 << i, b & ~ms[i]
            turn_b = not turn_b
        if log:
            games.append([tuple(t) for t in log])
    return games


# ---------------------------------------------------------------- 押し間違い


def span(c: float, k: int, s: float) -> float:
    """真ん中を狙って、k マス隣の幅に入る確率（1方向）。"""
    f = lambda v: 0.5 * (1 + math.erf(v / s / math.sqrt(2)))
    return f((k + 0.5) * c) - f((k - 0.5) * c)


def wrong_rate(n: int, c: float, s: float, ms: dict[int, int], aim: int) -> float:
    """aim を狙って、別の置けるマスに入る確率。"""
    p = [span(c, k, s) for k in range(n)]
    return sum(p[abs(j % n - aim % n)] * p[abs(j // n - aim // n)] for j in ms if j != aim)


def cmd_taps(count: int = 300) -> None:
    rng = random.Random(SEED)
    print(f"## 終盤の黒番で、狙ったマスを外す割合と、そのうち別の置けるマスに入って石が置かれる割合（iPhone 6 相当、各{count}局、残り空き8マス以下）")
    print("置ける所のどれも同じ確率で狙うとした平均。1局の列は、その局の黒の手をすべて押す間に、1度でも違う所へ石が置かれる割合")
    rows = []
    sets = [(n, 8, False) for n in SIZES] + [(6, 8, True), (10, 20, False)]
    for n, empties, solved in sets:
        games = endings(n, count, empties, rng, solved)
        turns = [t for g in games for t in g]
        pairs = [(ms, a) for ms, _, _ in turns for a in ms]
        adj = statistics.mean(any(max(abs(j % n - a % n), abs(j // n - a // n)) == 1 for j in ms if j != a) for ms, a in pairs)
        c = cell_px(PHONES[0], n)
        line: list[object] = [f"{n}×{n}" + ("（解ける局面）" if solved else f"（空き{empties}以下）" if empties != 8 else ""), f"{c:.1f}",
                              f"{statistics.mean(len(ms) for ms, _, _ in turns):.1f}", f"{adj:.0%}"]
        for s in (6, 8):
            miss = 1 - span(c, 0, s) ** 2
            wrong = statistics.mean(wrong_rate(n, c, s, ms, a) for ms, a in pairs)
            whole = statistics.mean(1 - math.prod(1 - wrong_rate(n, c, s, ms, a) for ms, a, _ in g) for g in games)
            line.append(f"{miss:.2%} / {wrong:.2%} / {whole:.1%}")
        line.append(f"{statistics.mean(len(g) for g in games):.1f}")
        line.append(f"{statistics.mean(ms[a].bit_count() + 1 for ms, a, _ in turns):.1f} / {statistics.mean((ms[a] | 1 << a | r).bit_count() for ms, a, r in turns):.1f}")
        rows.append(line)
    table(["盤", "マス px", "置ける所", "8方向の隣も置ける", "σ6: 外す / 置かれる / 1局", "σ8: 外す / 置かれる / 1局", "1局の黒の手", "変わるマス 黒の1手 / 白の応手まで"], rows)
    print("## 同じ局面（10×10、空き8以下）で、マスの大きさだけを変えたとき（σ8）")
    games = endings(10, count, 8, random.Random(SEED))
    rows = []
    for c in (28, 32, 35.1, 39, 43.9, 50.1, 58.5):
        whole = statistics.mean(1 - math.prod(1 - wrong_rate(10, c, 8, ms, a) for ms, a, _ in g) for g in games)
        rows.append([c, f"{1 - span(c, 0, 8) ** 2:.2%}", f"{whole:.1%}"])
    table(["マス px", "外す", "1局で1度でも違う所へ置かれる"], rows)


# ---------------------------------------------------------------- 盤を動かす


def cmd_pan(count: int = 300) -> None:
    rng = random.Random(SEED)
    w, h = area(PHONES[0])
    print(f"## マスの大きさを保って盤を横に動かす（iPhone 6 相当、盤の枠 {w}×{h}、各{count}局、残り空き8マス以下）")
    print("一目で見えない黒番 = 置ける所と返る石の全部が、1つの見える範囲に入らない黒番。動かす回数 = 打つ手と、その手と白の応手で変わるマスが見えるまで動かす、1局の回数。端で切れる列は見えないものとする")
    rows = []
    for n in (8, 9, 10):
        games = endings(n, count, 8, rng)
        for c in (44, 50, 56):
            if c < cell_px(PHONES[0], n) + 1:  # 盤の全体が見えるときと同じ
                continue
            vis = min(n, w // c)
            hidden, pans = [], []
            for g in games:
                x0, k = None, 0
                for ms, a, reply in g:
                    every = 0
                    for i, f in ms.items():
                        every |= f | 1 << i
                    xs = [i % n for i in range(n * n) if every >> i & 1]
                    hidden.append(max(xs) - min(xs) + 1 > vis)
                    need = [i % n for i in range(n * n) if (ms[a] | 1 << a | reply) >> i & 1]
                    lo, hi = min(need), max(need)
                    if hi - lo + 1 > vis:
                        k += 1 + (x0 is not None)
                        x0 = hi - vis + 1
                    elif x0 is None or lo < x0 or hi >= x0 + vis:
                        k += x0 is not None
                        x0 = min(lo, n - vis) if x0 is None or lo < x0 else hi - vis + 1
                pans.append(k)
            rows.append([f"{n}×{n}", f"{cell_px(PHONES[0], n):.1f}", c, f"{min(1, w / c / n) * min(1, h / c / n):.0%}", f"{statistics.mean(hidden):.0%}", f"{statistics.mean(pans):.1f}（最大 {max(pans)}）"])
    table(["盤", "全体を見せたときのマス px", "保つマス px", "見える割合", "一目で見えない黒番", "動かす回数の平均"], rows)


# ---------------------------------------------------------------- ブラウザ

PAGE = r"""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
*{box-sizing:border-box;margin:0}button{border:0;padding:0;background:none}
#f{position:fixed;inset:0;display:flex;flex-direction:column;overflow:hidden;background:#cfd6e6}
#a{height:100px;flex:none}#band{flex:none}main{flex:1;min-height:0;margin:0 12px;display:flex;align-items:center;justify-content:center}
main.pan{justify-content:flex-start;overflow-x:auto}
#b{display:grid;flex:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
#b button{outline:.67px solid #234;background:#6f9c86;display:grid;place-items:center}
#b i{width:80%;aspect-ratio:1;border-radius:50%}#b .B i{background:#111}#b .W i{background:#fff}
footer{height:97px;flex:none;padding-top:22px;text-align:center}#r{width:48px;height:48px;border-radius:50%;background:#fff}#z{height:12px;flex:none}
</style><div id="f"><div id="a"></div><div id="band"></div><main><div id="b"></div></main><footer><button id="r">↶</button></footer><div id="z"></div></div>
<script>
const q=new URLSearchParams(location.search),N=+q.get('n'),mode=q.get('mode')||'touch',b=document.getElementById('b'),keep=+q.get('keep'),M=document.querySelector('main');
document.getElementById('band').style.height=(q.get('band')||0)+'px';if(keep)M.className='pan';
const cell=keep||Math.min(M.clientWidth,M.clientHeight,672)/N;b.style.gridTemplate=`repeat(${N},${cell}px)/repeat(${N},${cell}px)`;
// 6×6 は認識合わせの見本の1問目。ほかは、置ける所のある同じ形を左上に置く
const S='BBBBBB/WWBWWW/.WWBW./..WWBB/.WWBBB/.BBBBB'.split('/');
let g=Array.from({length:N*N},(_,i)=>(S[i/N|0]||'')[i%N]||'.'),busy=false;window.log=[];
const flips=(c,i)=>{if(g[i]!=='.')return[];const o=c==='B'?'W':'B',r=[];for(let a=-1;a<2;a++)for(let d=-1;d<2;d++)if(a||d){const t=[];let u=(i/N|0)+a,v=i%N+d;while(u>=0&&v>=0&&u<N&&v<N&&g[u*N+v]===o){t.push(u*N+v);u+=a;v+=d}if(t.length&&u>=0&&v>=0&&u<N&&v<N&&g[u*N+v]===c)r.push(...t)}return r};
const els=[],draw=()=>els.forEach((e,i)=>e.className=g[i]),put=(c,i,f)=>{g[i]=c;f.forEach(k=>g[k]=c);draw()};
const press=i=>{if(busy){log.push('待ち'+i);return}const f=flips('B',i);if(!f.length){log.push('×'+i);return}log.push('○'+i);put('B',i,f);
const w=g.map((_,k)=>[k,flips('W',k)]).filter(([,f])=>f.length);if(w.length){busy=true;setTimeout(()=>{put('W',...w[0]);log.push('白'+w[0][0]);busy=false},800)}};
// 下の2つは frontend/src/components/touch-tap.ts の useTouchTap と useOverlappingTouchTap を写したもの
let last=null;const held=new Map,inside=(e,el)=>{const r=el.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom};
const stale=e=>e.detail!==0&&last!==null&&e.timeStamp-last<700,fire=id=>{const t=held.get(id);held.delete(id);if(t)t()};
for(let i=0;i<N*N;i++){const el=document.createElement('button');el.innerHTML='<i></i>';els.push(el);b.append(el);
if(mode==='click')el.addEventListener('click',()=>press(i));
if(mode==='touch'){el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'||!e.isPrimary||!inside(e,el))return;last=e.timeStamp;press(i)});el.addEventListener('click',e=>{if(!stale(e))press(i)})}
if(mode==='overlap'){el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;for(const id of [...held.keys()])fire(id);held.set(e.pointerId,()=>press(i))});
el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;last=e.timeStamp;inside(e,el)?fire(e.pointerId):held.delete(e.pointerId)});el.addEventListener('pointercancel',e=>held.delete(e.pointerId));el.addEventListener('click',e=>{if(!stale(e))press(i)})}}
draw();
window.misdirect=(a,z)=>{for(const i of [a,z]){const r=els[i].getBoundingClientRect(),o={bubbles:true,pointerType:'touch',isPrimary:true,pointerId:9,clientX:r.x+5,clientY:r.y+5};els[i].dispatchEvent(new PointerEvent('pointerdown',o));els[i].dispatchEvent(new PointerEvent('pointerup',o));els[a].dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))}};
window.info=()=>{const B=b.getBoundingClientRect(),U=document.getElementById('r').getBoundingClientRect(),m=M.getBoundingClientRect();return{cell,l:B.left,t:B.top,r:B.right,bt:B.bottom,mt:m.top,mb:m.bottom,ub:U.bottom,sx:M.scrollLeft,page:[scrollX,scrollY].join(),z:visualViewport.scale}};
</script>"""

COMMON = r"""
const {chromium,devices}=require('playwright'),path=require('path');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const send=(c,type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
const swipe=async(c,p,dx,dy,steps=10)=>{await send(c,'touchStart',[{...p,id:0}]);for(let k=1;k<=steps;k++){await send(c,'touchMove',[{x:p.x+dx*k/steps,y:p.y+dy*k/steps,id:0}]);await sleep(16)}await send(c,'touchEnd',[]);await sleep(350)};
"""

BROWSER = COMMON + r"""
const [,,page,devs,shots]=process.argv;const {screenCheckContextOptions}=require(devs);
(async()=>{const br=await chromium.launch();
const open=async(d,n,query='')=>{const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();g.on('pageerror',e=>console.log('pageerror',e.message));await g.goto(`file://${page}?n=${n}${query}`);const i=await g.evaluate(()=>info());return{x,g,i,c:d==='pc'?null:await x.newCDPSession(g),at:k=>({x:i.l+(k%n+.5)*i.cell,y:i.t+(Math.floor(k/n)+.5)*i.cell}),took:()=>g.evaluate(()=>log.splice(0).join(' ')||'なし')}};
const tap=async(o,k,hold=20,gap=40)=>{await send(o.c,'touchStart',[{...o.at(k),id:0}]);await sleep(hold);await send(o.c,'touchEnd',[]);await sleep(gap)};
console.log('### 寸法（band = 見出しと盤の間に手番などを置く帯の高さ）');
for(const d of ['iphone-6','iphone-16','pc'])for(const band of [0,80,104])for(const n of [4,6,8,9,10]){const o=await open(d,n,`&band=${band}`),i=o.i,v=o.g.viewportSize();
if(band===0||n===10)console.log(d,`${n}x${n} band ${band}`,'マス',i.cell.toFixed(1),'盤',[i.l,i.t,i.r,i.bt].map(x=>x.toFixed(1)).join(','),'待った下端',i.ub,'収まる',i.l>=0&&i.r<=v.width&&i.t>=i.mt-.1&&i.bt<=i.mb+.1&&i.ub<=v.height);
if(shots&&band===0&&d!=='pc')await o.g.screenshot({path:path.join(shots,`${d}-${n}.png`)});await o.x.close()}
console.log('### 受け方（iPhone 6 相当、見本の6×6）。○ = 石を置いた、× = 置けない所、待ち = 白の番に押して無視した');
for(const mode of ['click','touch','overlap']){const q=`&mode=${mode}`;
let o=await open('iphone-6',6,q);for(const k of [17,19,12])await tap(o,k);await sleep(300);console.log(mode,'白が休みの3手を60msごとに 17,19,12:',await o.took());await o.x.close();
o=await open('iphone-6',6,q);await tap(o,17);await tap(o,17);await sleep(300);console.log(mode,'同じマス17を60msで2回:',await o.took(),'拡大率',(await o.g.evaluate(()=>info())).z);await o.x.close();
o=await open('iphone-6',6,q);await tap(o,19);await sleep(200);await tap(o,17);await sleep(900);await tap(o,17);await sleep(300);console.log(mode,'19を打ち、白の番に17、白が打った後に17:',await o.took());await o.x.close();
o=await open('iphone-6',6,q);const A={...o.at(17),id:0},B={...o.at(19),id:1};await send(o.c,'touchStart',[A]);await sleep(30);await send(o.c,'touchStart',[A,B]);await sleep(30);await send(o.c,'touchEnd',[B]);await sleep(30);await send(o.c,'touchEnd',[]);await sleep(400);console.log(mode,'17を離す前に19を押す:',await o.took());await o.x.close();
o=await open('iphone-6',6,q);await o.g.evaluate(()=>misdirect(17,19));console.log(mode,'2回目の click が1回目の位置へ届く（合成イベント。17→19）:',await o.took());await o.x.close();
o=await open('iphone-6',6,q);for(const [n,dx,dy] of [['縦に200px',0,200],['横に200px',-200,0]]){await swipe(o.c,o.at(17),dx,dy);const i=await o.g.evaluate(()=>info());console.log(mode,'17から指を',n,'動かす:',await o.took(),'ページ',i.page,'拡大率',i.z)}await o.x.close()}
console.log('### 44pxに保って横に動かす 10×10（iPhone 6 相当）。マス31（見本の19と同じ、置ける所）の真ん中から左へ指を動かしたとき');
for(const mode of ['touch','overlap'])for(const d of [0,4,8,12,16,20,24,40]){const o=await open('iphone-6',10,`&mode=${mode}&keep=44`);await swipe(o.c,o.at(31),-d,0,4);const i=await o.g.evaluate(()=>info());console.log(mode,`${d}px`,'受けた押し:',await o.took(),'盤の動き',i.sx);await o.x.close()}
await br.close()})();
"""

APP = COMMON + r"""
const [,,url,devs]=process.argv;const {screenCheckContextOptions}=require(devs);
// 盤のマスは、画面に出ているボタンのうち、同じ大きさのものが16個以上あるものとみなす
const measure=()=>{const c={};for(const e of document.querySelectorAll('section button')){const r=e.getBoundingClientRect();if(r.width<8)continue;const k=r.width.toFixed(1)+'×'+r.height.toFixed(1);(c[k]??=[]).push(r)}const [k,v]=Object.entries(c).sort((a,b)=>b[1].length-a[1].length)[0]??['なし',[]];const u=[...document.querySelectorAll('button')].find(e=>e.getAttribute('aria-label')==='待った')?.getBoundingClientRect();
return{k,n:v.length,l:Math.min(...v.map(r=>r.left)),t:Math.min(...v.map(r=>r.top)),r:Math.max(...v.map(r=>r.right)),b:Math.max(...v.map(r=>r.bottom)),u:u&&[u.width,u.top,u.bottom]}};
(async()=>{const br=await chromium.launch();
for(const d of ['iphone-6','iphone-16'])for(const game of ['takuzu','light-up','nurikabe','tsume-shogi','lights-off','nanpure','minesweeper']){const seen=new Map;for(let k=0;k<5;k++){const x=await br.newContext(screenCheckContextOptions(d,devices)),g=await x.newPage();
try{await g.goto(`${url}/puzzles/${game}?level=5`);await g.getByRole('button',{name:'ランダムに遊ぶ'}).click();await g.waitForURL(`**/puzzles/${game}/play/*`);await g.waitForTimeout(1500);const m=await g.evaluate(measure);seen.set(m.n,m)}catch(e){console.log(d,game,'NG',e.message.split('\n')[0])}await x.close()}
const m=seen.get(Math.max(...seen.keys()));if(m)console.log(d,game,'マス',m.k,'個数',m.n,'盤',[m.l,m.t,m.r,m.b].map(v=>v.toFixed(0)).join(','),'待った 幅・上・下',m.u?m.u.join(','):'なし')}
const x=await br.newContext(screenCheckContextOptions('iphone-6',devices)),g=await x.newPage();await g.goto(`${url}/puzzles/takuzu?level=5`);await g.getByRole('button',{name:'ランダムに遊ぶ'}).click();await g.waitForURL('**/play/*');await g.waitForTimeout(1500);
const c=await x.newCDPSession(g),state=()=>g.evaluate(()=>({z:visualViewport.scale,y:scrollY,top:document.querySelector('section button')?.getBoundingClientRect().top}));
console.log('タクズの盤の上で: 始め',JSON.stringify(await state()));await swipe(c,{x:187,y:250},0,200);console.log('縦に200px動かした後',JSON.stringify(await state()));
await c.send('Input.synthesizePinchGesture',{x:187,y:330,scaleFactor:2});await g.waitForTimeout(400);console.log('2本指で2倍に広げた後',JSON.stringify(await state()));
await br.close()})();
"""


def run_node(script: str, args: list[str]) -> None:
    devices = str(Path(__file__).resolve().parents[5] / "scripts/screen-check-devices.cjs")
    root = subprocess.run(["npm", "root", "-g"], check=True, capture_output=True, text=True).stdout.strip()
    with tempfile.TemporaryDirectory() as tmp:
        page, driver = Path(tmp) / "page.html", Path(tmp) / "driver.cjs"
        page.write_text(PAGE, encoding="utf-8")
        driver.write_text(script, encoding="utf-8")
        args = [str(page) if a == "PAGE" else devices if a == "DEVICES" else a for a in args]
        subprocess.run(["node", str(driver), *args], check=True, timeout=550, env={**os.environ, "NODE_PATH": root})


def main() -> None:
    commands = {"layout": cmd_layout, "taps": cmd_taps, "pan": cmd_pan}
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=[*commands, "all", "browser", "app"])
    ap.add_argument("--shots")
    ap.add_argument("--url", default="http://localhost:5173")
    a = ap.parse_args()
    if a.command == "browser":
        run_node(BROWSER, ["PAGE", "DEVICES"] + ([a.shots] if a.shots else []))
    elif a.command == "app":
        run_node(APP, [a.url.rstrip("/"), "DEVICES"])
    for name, run in commands.items():
        if a.command in (name, "all"):
            run()


if __name__ == "__main__":
    main()
