"""四角に切れ 導入調査（音）の計測。標準ライブラリだけで書き、--synth は node の playwright（Chromium）と ffmpeg、--mock は google-chrome を呼ぶ。

    python3 <ルート>/docs/パズル/導入調査/四角に切れ/調査コード/shikaku_sound.py                   # 1. 2. 3.
    python3 .../shikaku_sound.py --synth --output <ディレクトリ>  # 4. 題材の案ごとに試しの音を合成し、大きさを測る
    python3 .../shikaku_sound.py --mock --output <ディレクトリ>   # 5. 題材の案ごとの盤面の見本（HTML と PNG）を書き出す

1. 同梱している効果音（frontend/src/**/*.flac）の本数・大きさを、FLAC の STREAMINFO とメタデータのブロックから数える。
2. タイトルの上限 4000ms（frontend/src/lib/app-launch.ts）で全部を読み込むのに要る帯域の算術。
   往復・同時接続・デコードは入れない。
3. 1問で音を付けうる出来事の回数。盤は「左上の空きから順にランダムな長方形で埋め、数字を四角の中のランダムなマスに置き、
   一意解のものだけ残す」で作る。大きさ・四角の上限は実験の条件で、仕様でも難易度の案でもない。
   遊び方の模型は「答えの四角を1回ずつ、角から角へ引く」。引き直し・誤り・消す操作は入っていないので、回数は下限。
4. 試しの音は、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。聞いていない。
   大きさ（KB）の見積もりのためのもので、製品の音の案ではない。
5. 盤面の見本は 10×10・1マス35px・途中まで切った状態。色は比べるための仮の値。
"""

from __future__ import annotations

import argparse
import array
import base64
import json
import math
import random
import statistics
import subprocess
import tempfile
from collections import defaultdict
from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[5]
SOURCE = REPOSITORY / "frontend/src"
LIMIT_SECONDS = 4.0
RATE = 48_000


# --- 1. と 2. -------------------------------------------------------------

def flac_info(data: bytes) -> tuple[float, int]:
    """長さ（秒）と PADDING のブロックのバイト数。"""
    assert data[:4] == b"fLaC"
    position, padding, seconds = 4, 0, 0.0
    while True:
        head, length = data[position], int.from_bytes(data[position + 1:position + 4], "big")
        if head & 0x7F == 0:
            bits = int.from_bytes(data[position + 14:position + 22], "big")
            seconds = (bits & 0xFFFFFFFFF) / (bits >> 44)
        elif head & 0x7F == 1:
            padding += 4 + length
        position += 4 + length
        if head & 0x80:
            return seconds, padding


def report_existing() -> None:
    owners: dict[str, list[tuple[int, int, float]]] = defaultdict(list)
    for path in sorted(SOURCE.glob("**/*.flac")):
        parts = path.relative_to(SOURCE).parts
        data = path.read_bytes()
        seconds, padding = flac_info(data)
        owners[parts[1] if parts[0] == "games" else "(アプリ)"].append((len(data), padding, seconds))
    print("## 1. 同梱している効果音\n| 持ち主 | 本数 | KB | PADDING を除いた KB | 秒 |\n|---|---:|---:|---:|---:|")
    for owner, rows in owners.items():
        size, padding = sum(r[0] for r in rows), sum(r[1] for r in rows)
        print(f"| {owner} | {len(rows)} | {size / 1000:.1f} | {(size - padding) / 1000:.1f} | {sum(r[2] for r in rows):.2f} |")
    games = [rows for owner, rows in owners.items() if owner != "(アプリ)"]
    everything = [row for rows in owners.values() for row in rows]
    total, padding = sum(r[0] for r in everything), sum(r[1] for r in everything)
    counts = sorted(len(rows) for rows in games)
    net = sorted(sum(r[0] - r[1] for r in rows) / 1000 for rows in games)
    print(f"合計 {len(everything)} 本・{total / 1000:.1f} KB（PADDING {padding / 1000:.1f} KB）")
    print(f"ゲーム {len(games)} 個: 本数 {counts[0]}〜{counts[-1]}・中央 {statistics.median(counts)}、"
          f"PADDING を除いた KB {net[0]:.1f}〜{net[-1]:.1f}・中央 {statistics.median(net):.1f}")
    print("\n## 2. 4秒で全部を読み込むのに要る帯域（算術）")
    for label, extra in (("今", 0), ("+20KB", 20_000), ("+25KB", 25_000), ("+30KB", 30_000)):
        print(f"- {label}: {(total + extra) * 8 / LIMIT_SECONDS / 1000:.0f} kbps（{extra / total:+.1%}）")


# --- 3. -------------------------------------------------------------------

Rect = tuple[int, int, int, int]  # 上, 左, 高さ, 幅


def make_partition(size: int, cap: int, rng: random.Random) -> list[Rect] | None:
    owner = [[False] * size for _ in range(size)]
    rects = []
    for r in range(size):
        for c in range(size):
            if owner[r][c]:
                continue
            free = 0
            while c + free < size and not owner[r][c + free]:
                free += 1
            shapes = [(h, w) for h in range(1, size - r + 1) for w in range(1, free + 1) if 2 <= h * w <= cap]
            if not shapes:
                return None
            h, w = rng.choice(shapes)
            for rr in range(r, r + h):
                for cc in range(c, c + w):
                    owner[rr][cc] = True
            rects.append((r, c, h, w))
    return rects


def count_solutions(size: int, clues: dict[tuple[int, int], int], limit: int = 2) -> int:
    full = (1 << size * size) - 1
    clue_mask = sum(1 << r * size + c for r, c in clues)
    placements = []
    for (r, c), area in clues.items():
        options = []
        for h in range(1, min(size, area) + 1):
            if area % h or area // h > size:
                continue
            w = area // h
            for top in range(max(0, r - h + 1), min(r, size - h) + 1):
                for left in range(max(0, c - w + 1), min(c, size - w) + 1):
                    mask = sum(((1 << w) - 1) << (rr * size + left) for rr in range(top, top + h))
                    if mask & clue_mask == 1 << r * size + c:
                        options.append(mask)
        placements.append(options)

    def search(covered: int, rest: list[list[int]]) -> int:
        if not rest:
            return 1 if covered == full else 0
        rest = [[m for m in options if not m & covered] for options in rest]
        reach = covered
        for options in rest:
            for m in options:
                reach |= m
        if reach != full:
            return 0
        index = min(range(len(rest)), key=lambda i: len(rest[i]))
        found = 0
        for m in rest[index]:
            found += search(covered | m, rest[:index] + rest[index + 1:])
            if found >= limit:
                break
        return found

    return search(0, placements)


def make_puzzles(size: int, cap: int, wanted: int) -> tuple[list[tuple[list[Rect], dict]], int]:
    puzzles, seed = [], 0
    while len(puzzles) < wanted:
        rng = random.Random(seed)
        seed += 1
        rects = make_partition(size, cap, rng)
        if rects is None:
            continue
        clues = {(r + rng.randrange(h), c + rng.randrange(w)): h * w for r, c, h, w in rects}
        if count_solutions(size, clues) == 1:
            puzzles.append((rects, clues))
    return puzzles, seed


def spread(values: list[float]) -> str:
    return f"中央 {statistics.median(values):g}（{min(values):g}〜{max(values):g}）"


def report_play(wanted: int) -> None:
    print("\n## 3. 1問で音を付けうる出来事（答えの四角を1回ずつ引く模型。実験の条件）")
    for size, cap in ((7, 8), (10, 12), (12, 16)):
        puzzles, tried = make_puzzles(size, cap, wanted)
        cuts = [len(rects) for rects, _ in puzzles]
        steps = [sum(h + w - 2 for _, _, h, w in rects) for rects, _ in puzzles]
        fewest = [sum(max(h, w) - 1 for _, _, h, w in rects) for rects, _ in puzzles]
        each = [h + w - 2 for rects, _ in puzzles for _, _, h, w in rects]
        print(f"- {size}×{size}・四角は2〜{cap}マス、seed 0〜{tried - 1} のうち一意の {len(puzzles)} 問")
        print(f"  - 四角ができる回数: {spread(cuts)}")
        print(f"  - なぞる間に囲んだマスの数が変わる回数（縦横に1マスずつ進む）: {spread(steps)}。"
              f"斜めに進んで縦横が同時に変わる最少: {spread(fewest)}")
        print(f"  - 四角1つあたり: {spread(each)}、4回以下 {sum(n <= 4 for n in each) / len(each):.0%}")
        print(f"  - 鳴る回数の合計（なぞる＋できる）: {spread([a + b for a, b in zip(cuts, steps)])}")
    print("- 1マス35px を横切る間隔（算術）: " + "、".join(f"{v}px/秒で {35 / v * 1000:.0f}ms" for v in (300, 600, 1000, 1500)))


# --- 4. -------------------------------------------------------------------

def noise(seed, at, decay, gain, *filters, attack=0):
    return {"k": "n", "seed": seed, "at": at, "decay": decay, "gain": gain, "filters": filters, "attack": attack}


def tone(hz, at, decay, gain, attack=1):
    return {"k": "t", "hz": hz, "at": at, "decay": decay, "gain": gain, "attack": attack}


def chord(freqs, gap, decay, gain, attack):
    return [tone(f, i * gap, decay - i * decay * 0.1, gain, attack) for i, f in enumerate(freqs)]


# 名前: (長さ ms, 50ms 窓の最大 RMS dBFS, 層)
THEMES = {
    "板チョコ": {
        "stretched": (30, -46, [noise(1, 0, 3, 0.5, ("bandpass", 1900, 1.2)), tone(420, 0, 5, 0.3)]),
        "cut": (110, -37, [noise(2, 0, 1.5, 0.9, ("highpass", 1800, 0.7)), noise(3, 5, 7, 0.6, ("bandpass", 2600, 0.9)),
                           tone(310, 0, 13, 0.4), tone(930, 1, 7, 0.25)]),
        "fitted": (90, -40, [noise(4, 0, 9, 0.35, ("bandpass", 5200, 0.8), attack=4), noise(5, 26, 8, 0.4, ("bandpass", 4300, 0.9)),
                             tone(1318.5, 20, 16, 0.12, 3)]),
        "removed": (70, -41, [noise(6, 0, 8, 0.5, ("bandpass", 1300, 0.8), attack=3), tone(260, 2, 14, 0.2, 3)]),
        "clear-step": (180, -36, [noise(7, 0, 6, 0.3, ("bandpass", 4500, 0.9)), tone(784, 3, 45, 0.35, 3), tone(1568, 3, 26, 0.12, 3)]),
        "clear-finish": (700, -28, [noise(8, 0, 8, 0.3, ("lowpass", 900, 0.7)), *chord((261.63, 392, 523.25, 659.25), 16, 210, 0.2, 10)]),
    },
    "布": {
        "stretched": (35, -46, [noise(1, 0, 9, 0.5, ("bandpass", 2600, 0.7), attack=5)]),
        "cut": (150, -37, [noise(2, 0, 34, 0.5, ("bandpass", 3600, 0.8), attack=30), noise(3, 78, 2.5, 0.8, ("highpass", 3000, 0.7)),
                           tone(2650, 78, 9, 0.12), tone(3980, 79, 7, 0.08)]),
        "fitted": (90, -40, [noise(4, 0, 12, 0.4, ("lowpass", 1100, 0.7), attack=5), tone(659.25, 14, 20, 0.18, 4)]),
        "removed": (80, -41, [noise(6, 0, 15, 0.5, ("bandpass", 1500, 0.6), attack=10)]),
        "clear-step": (180, -36, [noise(7, 0, 8, 0.3, ("bandpass", 2200, 0.8)), tone(659.25, 3, 45, 0.35, 5), tone(1318.5, 3, 24, 0.1, 5)]),
        "clear-finish": (700, -28, [noise(8, 0, 16, 0.25, ("lowpass", 1200, 0.7), attack=6), *chord((220, 329.63, 440, 554.37), 18, 210, 0.2, 16)]),
    },
    "シートケーキ": {
        "stretched": (30, -46, [noise(1, 0, 7, 0.5, ("lowpass", 1500, 0.7), attack=4)]),
        "cut": (130, -37, [noise(2, 0, 16, 0.45, ("bandpass", 1500, 0.7), attack=12), noise(3, 52, 3, 0.7, ("bandpass", 1000, 0.8)),
                           tone(205, 52, 17, 0.5)]),
        "fitted": (120, -40, [noise(4, 0, 1.2, 0.3, ("highpass", 4000, 0.7)), tone(2093, 0, 22, 0.25), tone(3390, 0, 13, 0.1)]),
        "removed": (70, -41, [noise(6, 0, 10, 0.5, ("lowpass", 1200, 0.7), attack=6), tone(233, 4, 14, 0.15, 4)]),
        "clear-step": (180, -36, [tone(1046.5, 0, 45, 0.35, 3), tone(2790, 0, 18, 0.1, 2)]),
        "clear-finish": (700, -28, chord((261.63, 523.25, 659.25, 783.99, 1046.5), 18, 210, 0.2, 12)),
    },
}

RENDER_PAGE = """<!doctype html><script>
const themes=__THEMES__,rate=__RATE__;
function rnd(s){s>>>=0;return()=>{s=(s+0x6d2b79f5)>>>0;let v=s;v=Math.imul(v^(v>>>15),v|1);v^=v+Math.imul(v^(v>>>7),v|61);return((v^(v>>>14))>>>0)/2**32}}
(async()=>{const out={};for(const[t,ss]of Object.entries(themes))for(const[n,[ms,,layers]]of Object.entries(ss)){
const len=Math.round(ms/1000*rate),c=new OfflineAudioContext(1,len,rate);
for(const l of layers){const g=c.createGain(),at=l.at/1000,a=Math.max(l.attack,.5)/1000;g.connect(c.destination);
g.gain.setValueAtTime(0,0);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(l.gain,at+a);g.gain.setTargetAtTime(0,at+a,l.decay/1000);
if(l.k==='t'){const o=c.createOscillator();o.frequency.value=l.hz;o.connect(g);o.start(at);continue}
const b=c.createBuffer(1,len,rate),d=b.getChannelData(0),r=rnd(l.seed);for(let i=0;i<len;i++)d[i]=r()*2-1;
const s=c.createBufferSource();s.buffer=b;let x=s;for(const[type,f,q]of l.filters){const q2=c.createBiquadFilter();q2.type=type;q2.frequency.value=f;q2.Q.value=q;x.connect(q2);x=q2}
x.connect(g);s.start(at)}
const bytes=new Uint8Array((await c.startRendering()).getChannelData(0).slice().buffer);let s='';for(const b of bytes)s+=String.fromCharCode(b);out[t+'/'+n]=btoa(s)}
window.result=JSON.stringify(out)})()</script>"""

# --dump-dom は OfflineAudioContext の描画を待たないので、リポジトリの読み込み役を通して playwright で待つ。
NODE_RENDER = """(async()=>{const[loader,url]=process.argv.slice(1);const{chromium}=require(loader).loadPlaywright();
const b=await chromium.launch();const p=await b.newPage();await p.goto(url);await p.waitForFunction(()=>window.result);
process.stdout.write(await p.evaluate(()=>window.result));await b.close()})()"""


def chrome(*args: str) -> str:
    return subprocess.run(["google-chrome", "--headless", "--no-sandbox", "--disable-gpu", *args],
                          check=True, capture_output=True, text=True, timeout=120).stdout


def loudness_db(samples: list[float]) -> float:
    window = min(len(samples), RATE // 20)
    running = best = sum(v * v for v in samples[:window])
    for i in range(window, len(samples)):
        running += samples[i] ** 2 - samples[i - window] ** 2
        best = max(best, running)
    return 10 * math.log10(best / window + 1e-15)


def report_synth(output: Path) -> None:
    print("\n## 4. 題材の案ごとの試しの音（Chromium の OfflineAudioContext で合成。聞いていない）")
    page = output / "render.html"
    page.write_text(RENDER_PAGE.replace("__THEMES__", json.dumps(THEMES)).replace("__RATE__", str(RATE)), encoding="utf-8")
    rendered = json.loads(subprocess.run(["node", "-e", NODE_RENDER, str(REPOSITORY / "scripts/playwright-load.cjs"), page.as_uri()],
                                         check=True, capture_output=True, text=True, timeout=120).stdout)
    for theme, sounds in THEMES.items():
        total, cells = 0, []
        for name, (ms, level, _) in sounds.items():
            samples = array.array("f", base64.b64decode(rendered[f"{theme}/{name}"])).tolist()
            fade = RATE // 200
            samples = [v * min(1, (len(samples) - i) / fade) for i, v in enumerate(samples)]
            scale = 10 ** ((level - loudness_db(samples)) / 20)
            samples = [v * scale for v in samples]
            peak = max(map(abs, samples))
            assert peak < 0.95, (theme, name, peak)
            file = output / f"{theme}-{name}.flac"
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                            "-c:a", "flac", "-sample_fmt", "s16", "-map_metadata", "-1", "-bitexact", str(file)],
                           input=array.array("f", samples).tobytes(), check=True)
            data = file.read_bytes()
            size = len(data) - flac_info(data)[1]
            total += size
            cells.append(f"{name} {ms}ms {size / 1000:.1f}KB ピーク{20 * math.log10(peak):.0f}")
        print(f"- {theme}: 6本 合計 {total / 1000:.1f} KB（PADDING を除く） / " + "、".join(cells))


# --- 5. -------------------------------------------------------------------

# 地, 升目の線, 数字, 合った四角の色, 切り口の線, 違反の面, 違反の数字, 盤のまわり
MOCKS = {
    "板チョコ": ("#5b3423", "#46261a", "#fbeedb", ["#e9c46a", "#9ccfc0", "#c9b3e0", "#f2efe6"], "#2c160d", "#d8402f", "#fff", "#f3e3cf"),
    "布": ("#f1ebdc", "#ddd3bd", "#33302b", ["#9db7d5", "#e6c56e", "#a9c79a", "#cdb4d6"], "#4a4338", "#e26a5e", "#fff", "#46586b"),
    "シートケーキ": ("#fff6e6", "#eeddbe", "#5a3522", ["#ffd9a0", "#c8e2b0", "#f8c9d8", "#bfe0ea"], "#b98a54", "#dc4a3d", "#fff", "#a8c8c4"),
    "土地": ("#c9b48a", "#b39d71", "#2f2718", ["#8fbf5f", "#d9c044", "#5d9c6b", "#b7d08a"], "#5e4a2b", "#cf4a35", "#fff", "#7fa06a"),
}


def luminance(color: str) -> float:
    digits = color[1:] if len(color) == 7 else "".join(ch * 2 for ch in color[1:])
    parts = [int(digits[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    r, g, b = (p / 12.92 if p <= 0.04045 else ((p + 0.055) / 1.055) ** 2.4 for p in parts)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    high, low = sorted((luminance(a), luminance(b)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def report_mock(output: Path) -> None:
    print("\n## 5. 題材の案ごとの盤面の見本（10×10・1マス35px。色は仮）")
    (rects, clues), = make_puzzles(10, 12, 1)[0]
    size = 35
    blocks = []
    for theme, (ground, line, ink, fills, edge, bad, bad_ink, around) in MOCKS.items():
        dark = "#2b1a10"
        svg = [f'<rect width="350" height="350" fill="{ground}"/>']
        svg += [f'<path d="M{i * size} 0V350M0 {i * size}H350" stroke="{line}" stroke-width="1.5"/>' for i in range(11)]
        inks = {}
        for index, (r, c, h, w) in enumerate(rects):
            if index % 3 == 2 or index > len(rects) * 0.8:
                continue
            wrong = index == 4
            fill = bad if wrong else fills[index % len(fills)]
            svg.append(f'<rect x="{c * size + 1.5}" y="{r * size + 1.5}" width="{w * size - 3}" height="{h * size - 3}" '
                       f'fill="{fill}" stroke="{edge}" stroke-width="2"/>')
            for rr in range(r, r + h):
                for cc in range(c, c + w):
                    inks[rr, cc] = bad_ink if wrong else dark
        svg += [f'<text x="{(c + .5) * size}" y="{(r + .5) * size + 7}" text-anchor="middle" font-size="20" font-weight="700" '
                f'font-family="sans-serif" fill="{inks.get((r, c), ink)}">{n}</text>' for (r, c), n in clues.items()]
        blocks.append(f'<div style="background:{around};padding:12px;width:350px"><svg width="350" height="350">{"".join(svg)}</svg>'
                      f'<div style="font:14px sans-serif;background:#fff">{theme}</div></div>')
        print(f"- {theme}: 数字と地 {contrast(ink, ground):.1f}、数字と合った四角の最小 {min(contrast(dark, f) for f in fills):.1f}、"
              f"地と合った四角の最小 {min(contrast(ground, f) for f in fills):.1f}、地と違反の赤 {contrast(ground, bad):.1f}、地と升目の線 {contrast(ground, line):.2f}")
    page = output / "mock.html"
    page.write_text('<!doctype html><meta charset=utf-8><body style="margin:0;display:flex;gap:8px;width:1540px">' + "".join(blocks), encoding="utf-8")
    chrome("--window-size=1540,420", f"--screenshot={output / 'mock.png'}", page.as_uri())
    print(f"見本: {output / 'mock.png'}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--synth", action="store_true")
    parser.add_argument("--mock", action="store_true")
    parser.add_argument("--puzzles", type=int, default=30)
    parser.add_argument("--output", type=Path, default=None, help="--synth・--mock の書き出し先（既定は一時ディレクトリ）")
    args = parser.parse_args()
    if not (args.synth or args.mock):
        report_existing()
        report_play(args.puzzles)
        return
    output = args.output or Path(tempfile.mkdtemp(prefix="shikaku-sound-"))
    output.mkdir(parents=True, exist_ok=True)
    if args.synth:
        report_synth(output)
    if args.mock:
        report_mock(output)


if __name__ == "__main__":
    main()
