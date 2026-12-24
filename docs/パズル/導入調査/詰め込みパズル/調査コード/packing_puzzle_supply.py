"""詰め込みパズルの問題供給の調査: 広さごとの収率・候補の尽き方・並び・問題集の大きさ。

標準ライブラリだけで動く。生成と分類は packing_puzzle_difficulty.py をそのまま使い、値を変えない。

流れ: 1つのレベルと1つの広さの組。レベルの候補の番号 n のうち、n % (広さの数) が広さの番号になるものだけを
番号の順に調べる。流れの中の番号を k とすると n = k * (広さの数) + 広さの番号。

  python3 packing_puzzle_supply.py stream 出力のディレクトリ レベル 広さの番号 k の終わり [秒] [分担 i/n]
      k = 0 から終わりまで調べて追記する。秒で止め、同じ命令で続きから調べる。分担ごとに別のファイルへ書く
  python3 packing_puzzle_supply.py yields ディレクトリ      流れごとの収率・時間・95%区間・枠の重なり
  python3 packing_puzzle_supply.py space ディレクトリ       L1〜L3 の枠の尽き方と近い枠
  python3 packing_puzzle_supply.py order ディレクトリ       並べ方の比較
  python3 packing_puzzle_supply.py size ディレクトリ ゲームのディレクトリ   問題集の大きさ
  python3 packing_puzzle_supply.py mix ディレクトリ         採った問題の見た目の内訳・移植で気をつける値
  python3 packing_puzzle_supply.py resume 作業ディレクトリ   途中で止めた・分担した生成が、通した生成と同じになるか
"""
import gzip
import json
import math
import sys
import time
from collections import Counter, defaultdict
from functools import lru_cache
from itertools import combinations
from pathlib import Path

from packing_puzzle_difficulty import (CUT_SHARES, LEVELS, Board, Random, answer_rows, bits, candidate, conditions, dissect, frame_ok, from_rows, kind_of,
                                       make_frame, mirror_kind, normalize, orientations, problem_key, rotate, transform, WEIGHTS)

PER_LEVEL = 500
STREAMS = [(level, i) for level in LEVELS for i in range(len(LEVELS[level]["sizes"]))]


def quota(level, i):
    """広さごとに同じ数。割り切れない分は狭い広さから1問ずつ足す。"""
    n = len(LEVELS[level]["sizes"])
    return PER_LEVEL // n + (i < PER_LEVEL % n)


def size_name(level, i):
    a, b = LEVELS[level]["sizes"][i]
    return f"{a}x{b}"


# ---------------------------------------------------------------- 候補を調べる（再開できる）
def read_log(path):
    out = {}
    if path.exists():
        for line in path.read_text().split("\n"):
            try:
                r = json.loads(line)
            except ValueError:
                continue          # 途中で切れた最後の行
            out[r["k"]] = r
    return out


def examine(level, i, k):
    t0 = time.process_time()
    made, status, got, f = candidate(level, k * len(LEVELS[level]["sizes"]) + i)
    r = dict(k=k, status=status, level=got, sec=round(time.process_time() - t0, 6))
    if got is not None:
        r.update(rows=answer_rows(*made), look=f["look"], work=f["work"], peak=f["peak"], deep=f["deep"])
    return r


def stream(folder, level, i, end, seconds=570.0, shard=(0, 1)):
    Path(folder).mkdir(parents=True, exist_ok=True)
    path = Path(folder) / f"L{level}-{size_name(level, i)}.{shard[0]}of{shard[1]}.jsonl"
    done = read_log(path)
    text = path.read_bytes() if path.exists() else b""
    if text and not text.endswith(b"\n"):      # 途中で切れた行を捨てる
        path.write_bytes(text[:text.rfind(b"\n") + 1])
    t0 = time.time()
    with open(path, "a") as out:
        for k in range(shard[0], end, shard[1]):
            if k in done:
                continue
            if time.time() - t0 > seconds:
                print(f"L{level} {size_name(level, i)} k={k} で時間切れ。同じ命令で続きを調べる")
                return False
            out.write(json.dumps(examine(level, i, k), separators=(",", ":")) + "\n")
            out.flush()
    return True


def load(folder):
    """流れごとに、k = 0 から途切れない所までの記録。分担の数に依らない。"""
    out = {}
    for level, i in STREAMS:
        log = {}
        for p in sorted(Path(folder).glob(f"L{level}-{size_name(level, i)}.*.jsonl")):
            log.update(read_log(p))
        rows = []
        while len(rows) in log:
            rows.append(log[len(rows)])
        out[level, i] = rows
    return out


# ---------------------------------------------------------------- 採る
def frame_key(rows):
    board, _ = from_rows(rows)
    return min((b.H, b.W, b.cells) for b in (transform(board, [], k)[0] for k in range(8)))


def select(level, rows, want=None):
    """番号の順に採る。枠が回転・裏返しで重なるものは1回だけ。(採った記録, 見た候補の数, 重なりで飛ばした数)"""
    taken, seen, skip = [], set(), 0
    for n, r in enumerate(rows):
        if r["level"] != level:
            continue
        key = frame_key(r["rows"])
        if key in seen:
            skip += 1
            continue
        seen.add(key)
        taken.append(r)
        if want and len(taken) == want:
            return taken, n + 1, skip
    return taken, len(rows), skip


def poisson_range(x):
    """当たり x 件のときの件数の95%区間（Byar の近似）。"""
    low = x * (1 - 1 / (9 * x) - 1.96 / (3 * math.sqrt(x))) ** 3 if x else 0
    y = x + 1
    return low, y * (1 - 1 / (9 * y) + 1.96 / (3 * math.sqrt(y))) ** 3


def yields(folder):
    total = Counter()
    for (level, i), rows in load(folder).items():
        if not rows:
            continue
        hits = [r for r in rows if r["level"] == level]
        taken, _, skip = select(level, rows)
        sec = sum(r["sec"] for r in rows)
        want = quota(level, i)
        need = want * len(rows) / len(taken)
        cost = need * sec / len(rows)
        low, high = poisson_range(len(taken))
        a, b = cost * len(taken) / high, cost * len(taken) / low
        total[level] += cost
        other = Counter(r["level"] for r in rows if r["level"] not in (None, level))
        at = select(level, rows, want)
        real = f"実際に {want} 問まで {at[1]} 候補・飛ばした枠 {at[2]}・CPU {sum(r['sec'] for r in rows[:at[1]]):.0f}秒" if len(at[0]) == want else ""
        print(f"L{level} {size_name(level, i)} 候補 {len(rows)} 当たり {len(hits)} 枠の重なり {skip} 採れた {len(taken)} ({len(taken) / len(rows):.4%})",
              f"1候補 {sec / len(rows) * 1000:.1f}ms {sec / len(taken):.2f}秒/問 → {want}問 {need:.0f}候補 {cost / 60:.1f}分 (95% {a / 60:.1f}〜{b / 60:.1f})",
              f"ほかのレベル {dict(other)}", real)
        cs = conditions(level)
        part = defaultdict(lambda: [0, 0, 0.0])
        n = len(LEVELS[level]["sizes"])
        for r in rows:
            _, _, cut, holes = cs[(r["k"] * n + i) % len(cs)]
            for key in (f"欠け{cut}", f"穴{holes}"):
                part[key][0] += 1
                part[key][1] += r["level"] == level
                part[key][2] += r["sec"]
        print("    ", " ".join(f"{k}: {v[1]}/{v[0]} {v[2] / max(1, v[1]):.2f}秒/問" for k, v in sorted(part.items())))
    print("CPU 分", {k: round(v / 60, 1) for k, v in total.items()}, f"合計 {sum(total.values()) / 60:.0f}")


# ---------------------------------------------------------------- 枠の尽き方
def variants(cells, n):
    b = Board(n[0], n[1], cells)
    return [(v.H, v.W, v.cells) for v in (transform(b, [], k)[0] for k in range(8))]


def all_frames(H, W, cuts):
    """cuts マスを取った枠のうち frame_ok を通るものを、回転・裏返しで1つに数える。欠けと穴の作り方の制限は見ない（上限）。"""
    out = set()
    for cut in cuts:
        for gone in combinations(range(H * W), cut):
            m = (1 << (H * W)) - 1
            for g in gone:
                m &= ~(1 << g)
            if frame_ok(Board(H, W, m)):
                out.add(min(variants(m, (H, W))))
    return out


def space(folder):
    log = load(folder)
    for level, i in STREAMS:
        rows = log[level, i]
        if level > 3 or not rows:
            continue
        hits = [r for r in rows if r["level"] == level]
        seen, line = Counter(), []
        for n, r in enumerate(hits, 1):
            seen[frame_key(r["rows"])] += 1
            if n in (100, 200, 300, 500, 1000, 1500, 2000) or n == len(hits):
                line.append(f"{n}→{len(seen)}")
        one, two = sum(v == 1 for v in seen.values()), sum(v == 2 for v in seen.values())
        guess = len(seen) + one * (one - 1) / (2 * (two + 1))
        print(f"L{level} {size_name(level, i)} 当たり→違う枠", " ".join(line), f"Chao1 で枠の下限の見積もり {guess:.0f}")
        # 採る問題の中の、1マスの移し替え・1マスの欠けの差しかない枠
        taken = [r for r in select(level, rows, quota(level, i))[0]]
        keys = [frame_key(r["rows"]) for r in taken]
        forms = [[c for h, w, c in variants(k[2], k[:2]) if (h, w) == k[:2]] for k in keys]
        near = [min((keys[a][2] ^ c).bit_count() for c in forms[b]) for a in range(len(keys)) for b in range(a)]
        has = {1: set(), 2: set()}
        pairs = iter(near)
        for a in range(len(keys)):
            for b in range(a):
                d = next(pairs)
                if d <= 2:
                    has[d] |= {a, b}
                    has[2] |= {a, b}
        print(f"     採った {len(taken)} 問のうち、差が1マスの枠がある {len(has[1])}・2マスまでの枠がある {len(has[2])}")
    for (H, W), cuts in (((5, 5), (2, 4, 5)), ((6, 5), (3, 4))):
        print(f"枠の数の上限 {H}x{W} 欠けと穴 {cuts}マス:", len(all_frames(H, W, cuts)))
    both = defaultdict(set)
    whole = Counter()
    for level, i in STREAMS:
        for r in select(level, log[level, i], quota(level, i))[0]:
            both[level].add(frame_key(r["rows"]))
            whole[problem_key(*from_rows(r["rows"]))] += 1
    for level in LEVELS:
        looks = [Look(r, level, i) for i in range(len(LEVELS[level]["sizes"])) for r in select(level, log[level, i], quota(level, i))[0]]
        twins = [(a, b) for a, b in combinations(looks, 2) if a.size == b.size and gap(a, b) <= 2 and share(a, b) >= 0.75]
        sets = Counter(frozenset(x.kinds) for x in looks if len(x.kinds) == x.n)
        print(f"L{level} {len(looks)}問: 枠の差が2マスまでで、ピースの4分の3以上が同じ組 {len(twins)}（{len({id(x) for t in twins for x in t})}問）・ピースの組が同じ問題の重なり {sum(v - 1 for v in sets.values())}")
    print("採った問題の、レベルをまたいで同じ枠", {f"L{a}・L{b}": len(both[a] & both[b]) for a, b in combinations(LEVELS, 2) if both[a] & both[b]},
          "同じ問題", sum(v - 1 for v in whole.values()), "/", sum(whole.values()))


# ---------------------------------------------------------------- 並び
class Look:
    """並びを比べるための、始めの盤面で見えるもの。"""

    def __init__(self, r, level, i):
        board, pieces = from_rows(r["rows"])
        self.level, self.i, self.k = level, i, r["k"]
        self.size = (min(board.H, board.W), max(board.H, board.W))
        self.cut = board.H * board.W - board.cells.bit_count()
        self.holes = hole_count(board)
        self.n = len(pieces)
        kinds = [kind_of(board.coords(p)) for p in pieces]
        self.kinds = {min(k, mirror_kind(k)) for k in kinds}
        self.work, self.look = r["work"], r["look"]
        self.key = frame_key(r["rows"])
        self.forms = [c for h, w, c in variants(self.key[2], self.key[:2]) if (h, w) == self.key[:2]]
        self.rows = r["rows"]


def hole_count(board):
    outside = Board(board.H, board.W, board.full & ~board.cells)
    rim = board.full & ~(board.not_left & board.not_right) | ((1 << board.W) - 1) | ((1 << board.W) - 1) << ((board.H - 1) * board.W)
    return sum(1 for g in outside.regions(outside.cells) if not g & rim)


@lru_cache(maxsize=None)
def gap(a, b):
    return min((a.key[2] ^ c).bit_count() for c in b.forms)


def share(a, b):
    """同じ形のピースの数 ÷ 少ない側の数。裏返しは同じ形とみなす。"""
    return len(a.kinds & b.kinds) / min(len(a.kinds), len(b.kinds))


def alike(a, b):
    """続けて見ると似て見えるか: 広さが同じで枠の違いが2マスまで、または半分以上のピースが同じ形。"""
    return (a.size == b.size and gap(a, b) <= 2) or share(a, b) >= 0.5


def penalty(a, b):
    same = a.size == b.size
    return (4 * (same and gap(a, b) <= 2) + 2 * (same and gap(a, b) <= 4) + 4 * (share(a, b) >= 0.5) + share(a, b)
            + (a.cut == b.cut and same) + 0.5 * (a.holes == b.holes))


def round_robin(groups):
    """広さを順に回す。各組の中の順は保つ。"""
    return [g[j] for j in range(max(map(len, groups))) for g in groups if j < len(g)]


def spaced(groups, look=8, back=3):
    """広さを順に回し、各広さの先頭 look 問から、直前の back 問と最も似ていないものを出す（同点は番号の小さいほう）。"""
    left = [list(g) for g in groups]
    out = []
    while any(left):
        for g in left:
            if g:
                recent = out[-back:]
                pick = min(range(min(look, len(g))), key=lambda j: (sum(penalty(g[j], p) / (d + 1) for d, p in enumerate(reversed(recent))), j))
                out.append(g.pop(pick))
    return out


def order(folder):
    log = load(folder)
    for level in LEVELS:
        groups = []
        for i in range(len(LEVELS[level]["sizes"])):
            groups.append([Look(r, level, i) for r in select(level, log[level, i], quota(level, i))[0]])
        small = min(map(len, groups))
        groups = [g[:small] if small < 60 or level > 3 else g for g in groups]
        n = len(LEVELS[level]["sizes"])
        plans = {
            "生成の番号の順": sorted(sum(groups, []), key=lambda x: x.k * n + x.i),
            "広さごとにまとめる": sum(groups, []),
            "読む量の順": sorted(sum(groups, []), key=lambda x: (x.work, x.k)),
            "広さを順に回す": round_robin(groups),
            "広さを回し、似た問題を離す": spaced(groups),
        }
        print(f"L{level} {len(plans['広さを順に回す'])}問（広さごとに {[len(g) for g in groups]}）")
        for name, seq in plans.items():
            pairs = list(zip(seq, seq[1:]))
            near = [(a, b) for d in (1, 2) for a, b in zip(seq, seq[d:])]
            run = best = 1
            for a, b in pairs:
                run = run + 1 if a.size == b.size else 1
                best = max(best, run)
            half = len(seq) // 2
            f = lambda part, v: sorted(v(x) for x in part)[len(part) // 2]
            print(f"   {name:<14} 同じ広さが続く最長 {best}・隣が似ている {sum(alike(a, b) for a, b in pairs) / len(pairs):.1%}",
                  f"2つ先まで {sum(alike(a, b) for a, b in near) / len(near):.1%}・隣と同じ形のピース 平均 {sum(share(a, b) for a, b in pairs) / len(pairs):.2f}",
                  f"半分以上同じ {sum(share(a, b) >= .5 for a, b in pairs)}・枠の差2マスまで {sum(a.size == b.size and gap(a, b) <= 2 for a, b in pairs)}",
                  f"隣と同じ広さ・欠けの数・穴の数 {sum((a.size, a.cut, a.holes) == (b.size, b.cut, b.holes) for a, b in pairs) / len(pairs):.0%}",
                  f"読む量の中央 前半/後半 {f(seq[:half], lambda x: x.work)}/{f(seq[half:], lambda x: x.work)} 欠け {f(seq[:half], lambda x: x.cut)}/{f(seq[half:], lambda x: x.cut)}")


# ---------------------------------------------------------------- 1問の持ち方と大きさ
def relabel(rows):
    """左上から出た順に A, B, … を付け直す。生成で切り分けた順を残さない。"""
    names = {}
    return ["".join("#" if c == "#" else names.setdefault(c, chr(65 + len(names))) for c in row) for row in rows]


def turns(kind):
    """違って見える向きの数。"""
    return len(orientations(kind))


def start_turns(rows, seed):
    """始めの向き: 答えの向きから時計回りに何回回したか。ピースは relabel の名前の順。全部が答えの向きなら引き直す。"""
    board, pieces = from_rows(rows)
    sides = [turns(kind_of(board.coords(p))) for p in pieces]
    rng = Random(f"start-{seed}")
    while True:
        out = [rng.below(s) for s in sides]
        if any(out):
            return "".join(map(str, out))


def taps_needed(rows, start):
    """答えの向きにするのに要る、時計回りのタップの最小の数。"""
    board, pieces = from_rows(rows)
    return sum((-int(t)) % turns(kind_of(board.coords(p))) for p, t in zip(pieces, start))


def filler(level, i, count):
    """問題集の大きさを見積もるための、答えの数を確かめない盤面（当たりの足りない分だけに使う）。"""
    out, k = [], 0
    cs = conditions(level)
    n = len(LEVELS[level]["sizes"])
    while len(out) < count:
        rng = Random(f"filler-{level}-{i}-{k}")
        frame = make_frame(rng, *cs[(k * n + i) % len(cs)])
        pieces = frame and dissect(rng, frame, weights=WEIGHTS)
        if pieces:
            out.append(dict(k=k, rows=answer_rows(frame, pieces), look=6, work=20, peak=12, deep=2, fake=1))
        k += 1
    return out


def size(folder, games):
    log = load(folder)
    forms = defaultdict(dict)
    need = defaultdict(list)
    fake = Counter()
    for level in LEVELS:
        groups = []
        for i in range(len(LEVELS[level]["sizes"])):
            got = select(level, log[level, i], quota(level, i))[0]
            fake[level] += quota(level, i) - len(got)
            groups.append(got + filler(level, i, quota(level, i) - len(got)))
        seq = round_robin(groups)
        for r in seq:
            r["rows"] = relabel(r["rows"])
            r["start"] = start_turns(r["rows"], "/".join(r["rows"]))
            need[level].append(taps_needed(r["rows"], r["start"]))
        n = len(groups)
        forms["答えの格子"][level] = ["/".join(r["rows"]) for r in seq]
        forms["答えの格子＋始めの向き"][level] = [["/".join(r["rows"]), r["start"]] for r in seq]
        forms["答えの格子＋始めの向き＋小さな整数2つ"][level] = [["/".join(r["rows"]), r["start"], r["look"], r["work"]] for r in seq]
        forms["答えの格子＋始めの向き＋小さな整数5つ"][level] = [["/".join(r["rows"]), r["start"], r["look"], r["work"], r["peak"], r["deep"], 2] for r in seq]
        forms["枠とピースを別々に＋答えの位置"][level] = [apart(r) for r in seq]
        forms["候補の番号だけ"][level] = [r["k"] * n for r in seq]
    print("答えの数を確かめていない盤面で埋めた数", dict(fake))
    for name, levels in forms.items():
        raw = json.dumps(dict(generatorVersion="1", levels=levels), separators=(",", ":")).encode()
        each = {lv: round(len(json.dumps(v, separators=(",", ":"))) / len(v)) for lv, v in levels.items()}
        print(f"  {name}: {len(raw) / 1000:.0f} KB・gzip {len(gzip.compress(raw, 9, mtime=0)) / 1000:.0f} KB  1問の bytes {each}")
    q = lambda v: "/".join(str(sorted(v)[int(p * (len(v) - 1))]) for p in (0, .1, .5, .9, 1))
    print("  始めの向きから答えの向きまでのタップの最小（最小/10/50/90/最大）", {lv: q(v) for lv, v in need.items()})
    print("  既存の問題集（件数・KB・gzip KB）")
    for p in sorted(Path(games).glob("*/problem/problem-pool.json")):
        raw = p.read_bytes()
        flat = json.dumps(json.loads(raw), separators=(",", ":"), ensure_ascii=False).encode()
        print("    ", p.parts[-3], "/".join(str(len(v)) for v in json.loads(raw)["levels"].values()),
              f"{len(raw) / 1000:.0f} KB・区切りなし {len(flat) / 1000:.0f}・gzip {len(gzip.compress(raw, 9, mtime=0)) / 1000:.0f}")


def apart(r):
    """枠の行と、ピースごとの始めの向きの形・答えの向き・左上の位置。答えの格子から求められるものを重ねて持つ形。"""
    board, pieces = from_rows(r["rows"])
    out = []
    for p, t in zip(pieces, r["start"]):
        cells = board.coords(p)
        shape = normalize(cells)
        for _ in range(int(t)):
            shape = rotate(shape)
        h, w = max(a for a, _ in shape) + 1, max(b for _, b in shape) + 1
        out.append(["/".join("".join("x" if (a, b) in shape else "." for b in range(w)) for a in range(h)), int(t),
                    min(a for a, _ in cells), min(b for _, b in cells)])
    return ["/".join(board.rows()), out]


def mix(folder):
    log = load(folder)
    for level in LEVELS:
        cs, n = conditions(level), len(LEVELS[level]["sizes"])
        looks = [Look(r, level, i) for i in range(n) for r in select(level, log[level, i], quota(level, i))[0]]
        count = lambda f: dict(sorted(Counter(map(f, looks)).items()))
        fewer = sum(x.holes != cs[(x.k * n + x.i) % len(cs)][3] for x in looks)
        still = 0.0
        for x in looks:
            board, pieces = from_rows(x.rows)
            still += math.prod(1 / turns(kind_of(board.coords(p))) for p in pieces)
        print(f"L{level} {len(looks)}問 欠けと穴のマス {count(lambda x: x.cut)} 枠から数えた穴 {count(lambda x: x.holes)}（生成条件の穴の数と違う {fewer}問） ピース {count(lambda x: x.n)}",
              f"向きを引いただけで全部が答えの向きになる割合 {still / len(looks):.4f}（500問で {500 * still / len(looks):.1f}問）")
        for share in CUT_SHARES[level]:
            for h, w in LEVELS[level]["sizes"]:
                if round(h * w * share) != math.floor(h * w * share + 0.5):
                    print(f"     丸め方で変わる: {h}x{w} の {share:.0%} は Python の round で {round(h * w * share)}、Math.round で {math.floor(h * w * share + 0.5)}")
    for total in (200, 300, 500, 1000):
        times = next(m for m in range(1, 9999) if 1 - (1 - 1 / total) ** m > 0.1) - 1
        print(f"{total}問から均等に引く: 次の1問が遊んだ問題である確率が10%以下なのは {times}回まで・100回の後で {1 - (1 - 1 / total) ** 100:.0%}")


# ---------------------------------------------------------------- 再開と分担
def resume(folder):
    """L2 の狭い広さの 300 候補を、通し・2回に切って再開・3つに分担 の3通りで調べ、採る問題が同じか。"""
    base = Path(folder)
    pick = lambda d: [(r["k"], r["rows"]) for r in select(2, load(d)[2, 0], 60)[0]]
    stream(base / "whole", 2, 0, 300)
    stream(base / "cut", 2, 0, 300, seconds=0.5)
    path = next((base / "cut").glob("*.jsonl"))
    before = len(read_log(path))
    path.write_bytes(path.read_bytes()[:-9])      # 書きかけで止まった形
    stream(base / "cut", 2, 0, 300)
    for s in range(3):
        stream(base / "split", 2, 0, 300, shard=(s, 3))
    a, b, c = pick(base / "whole"), pick(base / "cut"), pick(base / "split")
    print(f"途中で止めた所 {before}/300・採った {len(a)} 問・再開で同じ {a == b}・分担で同じ {a == c}")


if __name__ == "__main__":
    name, args = sys.argv[1], sys.argv[2:]
    if name == "stream":
        shard = tuple(int(x) for x in args[5].split("/")) if len(args) > 5 else (0, 1)
        stream(args[0], int(args[1]), int(args[2]), int(args[3]), float(args[4]) if len(args) > 4 else 570.0, shard)
    else:
        {"yields": yields, "space": space, "order": order, "size": size, "mix": mix, "resume": resume}[name](*args)
