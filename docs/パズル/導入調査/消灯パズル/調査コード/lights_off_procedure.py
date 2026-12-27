"""消灯パズル: 決まった手順(光を下へ追う手順)が面白さに与える影響の計測。

python3 <絶対パス>/lights_off_procedure.py [check|rect|kernel|few|holes|original|filter]  (省略すると全部)
"""
import random
import statistics as st
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lights_off_model import (  # noqa: E402
    Board, Chase, DIRECTIONS, greedy_read, intact_crosses, popcount, reading_search, rectangle)

SEED = 20261227


def mean(values):
    values = list(values)
    return st.fmean(values) if values else float("nan")


def pct(flags):
    return f"{100 * mean(flags):.0f}%"


def random_minimal(board, count, rng, tries=3000):
    """最少の数がちょうど count の問題(押すマスの組)を1つ選ぶ。"""
    for _ in range(tries):
        presses = sum(1 << i for i in rng.sample(range(board.n), count))
        if popcount(board.minimum(presses)) == count:
            return presses
    return None


def check():
    rng = random.Random(SEED)
    for rows in (rectangle(3, 3), rectangle(4, 4), rectangle(5, 5), rectangle(4, 6), ["##.##", "#####", ".###.", "#####", "##.##"]):
        board = Board(rows)
        assert len(board.coset) == 2 ** len(board.kernel)
        assert all(board.lights(k) == 0 for k in board.coset)
        chases = [Chase(board, d) for d in DIRECTIONS]
        for chase in chases:
            assert len(chase.table) == 2 ** (chase.s - len(board.kernel))
        for _ in range(200):
            answer = rng.getrandbits(board.n)
            lights = board.lights(answer)
            for chase in chases:
                assert board.lights(chase.solve(lights)[3]) == lights
            least = popcount(board.minimum(answer))
            nodes, found = reading_search(board, lights, least, 10 ** 7)
            assert found
            assert least == 0 or not reading_search(board, lights, least - 1, 10 ** 7)[1]
    # 4x4 は総当たりで最少の数を突き合わせる
    board = Board(rectangle(4, 4))
    brute = {}
    for x in range(1 << 16):
        key = board.lights(x)
        brute[key] = min(brute.get(key, 99), popcount(x))
    assert all(popcount(board.minimum(x)) == brute[board.lights(x)] for x in range(0, 1 << 16, 7))
    print("check ok")


def rect():
    print("\n## rect: 解ける明かりから一様に選んだ問題。大きさごとに 1000 問、追う向きは下")
    print("盤 | マス | 答えの数 | 1回目で消える | 覚える対応の数 | 試しの平均(押す数の少ない順) | "
          "タップ:素朴 | タップ:対応表 | 最少の数 | 点の数:手順後 | 差 | 比 | 最少と同数")
    sizes = [(n, n) for n in range(3, 9)] + [(4, 3), (5, 3), (5, 4), (6, 4), (6, 5), (7, 5), (7, 6), (8, 5), (8, 6)]
    for height, width in sizes:
        rng = random.Random(SEED)
        board = Board(rectangle(height, width))
        chase = Chase(board)
        rows = []
        for _ in range(1000):
            answer = rng.getrandbits(board.n) or 1
            result = chase.solve(board.lights(answer))
            rows.append((popcount(board.minimum(answer)), *result))
        least = [r[0] for r in rows]
        dots = [popcount(r[4]) for r in rows]
        print(f"{height}x{width} | {board.n} | {len(board.coset)} | {pct(r[5] for r in rows)} | {len(chase.table) - 1} | "
              f"{mean(r[1] for r in rows):.1f} | {mean(r[2] for r in rows):.0f} | {mean(r[3] for r in rows):.1f} | "
              f"{mean(least):.1f} | {mean(dots):.1f} | {mean(d - k for d, k in zip(dots, least)):.1f} | "
              f"{sum(dots) / sum(least):.2f} | {pct(d == k for d, k in zip(dots, least))}")


def kernel():
    print("\n## kernel: 押しても明かりが変わらない組")
    seen = set()
    for height in range(3, 9):
        for width in range(3, height + 1):
            board = Board(rectangle(height, width))
            sizes = sorted(popcount(k) for k in board.coset[1:])
            if sizes:
                print(f"{height}x{width}: 組の数 {len(sizes)} / 組ごとの押すマスの数 {sizes}")
                seen.add((height, width))
            else:
                print(f"{height}x{width}: 組は無い(答えは1つ)")
    for height, width in sorted(seen):
        if height > 5:
            continue
        board = Board(rectangle(height, width))
        patterns = sorted(board.coset[1:], key=popcount)
        print(f"{height}x{width} の組の形(#は押すマス、少ない順に最大4つ)")
        for r in range(height):
            print("   ".join("".join("#" if p >> board.index[(r, c)] & 1 else "-" for c in range(width)) for p in patterns[:4]))
    print("手順の後に最少へ直す: 1000 問")
    print("盤 | 直す必要がある | 最少より多い点の平均(必要な問題だけ) | 点の数が半分を超える組の数の平均(必要な問題だけ)")
    for height, width in ((4, 4), (5, 5), (5, 3), (7, 5)):
        rng = random.Random(SEED)
        board = Board(rectangle(height, width))
        chase = Chase(board)
        need = []
        for _ in range(1000):
            lights = board.lights(rng.getrandbits(board.n) or 1)
            dots = chase.solve(lights)[3]
            over = popcount(dots) - popcount(board.minimum(dots))
            better = sum(popcount(dots & k) * 2 > popcount(k) for k in board.coset[1:])
            need.append((over, better))
        fix = [n for n in need if n[0]]
        if fix:
            print(f"{height}x{width} | {pct(n[0] > 0 for n in need)} | {mean(n[0] for n in fix):.1f} | {mean(n[1] for n in fix):.1f}")
        else:
            print(f"{height}x{width} | 0% | - | -")


HEAD = ("盤 | 最少の数 | 問題 | 1回目で消える:下 | 同:4方向のどれか | 試しの平均 | タップ:素朴 | タップ:対応表 | 点の数:手順後 | "
        "最少と同数 | 試し5回以内 | 形だけの読みで最少 | 読みの枝 中央値 | 枝が上限 | 形が残る跡")


def compare(label, boards, count, samples, rng, cap=5000):
    rows = []
    for number in range(samples):
        board, chases = boards[number % len(boards)]
        if count > board.n:
            return
        answer = random_minimal(board, count, rng)
        if answer is None:
            continue
        lights = board.lights(answer)
        results = [chase.solve(lights) for chase in chases]
        # 当てずっぽうで決めるマスが最も少ない向きを選んで追う人
        chosen = min(range(4), key=lambda i: chases[i].s)
        read = greedy_read(board, lights)
        nodes, _ = reading_search(board, lights, count, cap)
        rows.append((results[0][4], any(r[4] for r in results), results[0][0], results[0][1], results[0][2],
                     popcount(results[0][3]), read is not None and popcount(read) == count,
                     nodes, intact_crosses(board, answer) / count, results[chosen][0]))
    if len(rows) < samples // 2:
        print(f"{label} | {count} | {len(rows)} 問しか作れず省略")
        return
    print(f"{label} | {count} | {len(rows)} | {pct(r[0] for r in rows)} | {pct(r[1] for r in rows)} | "
          f"{mean(r[2] for r in rows):.1f} | {mean(r[3] for r in rows):.0f} | {mean(r[4] for r in rows):.1f} | "
          f"{mean(r[5] for r in rows):.1f} | {pct(r[5] == count for r in rows)} | {pct(r[9] <= 5 for r in rows)} | {pct(r[6] for r in rows)} | "
          f"{st.median(r[7] for r in rows):.0f} | {pct(r[7] >= cap for r in rows)} | {pct(r[8] for r in rows)}")


def prepare(rows):
    board = Board(rows)
    return board, [Chase(board, d) for d in DIRECTIONS]


def few():
    print("\n## few: 最少の数をそろえた問題。四角い盤。各 200 問、読みの枝の上限 5000")
    print(HEAD)
    for n in (4, 5, 6, 7):
        boards = [prepare(rectangle(n, n))]
        for count in (3, 4, 5, 6, 7, 8, 10, 12, 15):
            compare(f"{n}x{n}", boards, count, 200, random.Random(SEED + count))


def random_holes(size, holes, rng):
    """穴を1マスずつ散らした盤。盤が1つにつながり、押しても1マスしか変わらない所が無いものだけ。"""
    while True:
        gone = set(rng.sample([(r, c) for r in range(size) for c in range(size)], holes))
        board = Board(["".join("." if (r, c) in gone else "#" for c in range(size)) for r in range(size)])
        if board.connected() and all(popcount(f) > 2 for f in board.footprint):
            return board.rows


HOLE_SETS = ((5, 2), (5, 4), (6, 4), (6, 6), (6, 8), (7, 6), (7, 9))


def hole_boards(size, holes):
    rng = random.Random(SEED + size * 100 + holes)
    return [prepare(random_holes(size, holes, rng)) for _ in range(40)]


SHAPES = {
    "ひし形25": ["...#...", "..###..", ".#####.", "#######", ".#####.", "..###..", "...#..."],
    "角なし5x5(21)": [".###.", "#####", "#####", "#####", ".###."],
    "角なし6x6(32)": [".####.", "######", "######", "######", "######", ".####."],
    "十字33": ["..###..", "..###..", "#######", "#######", "#######", "..###..", "..###.."],
    "輪24(5x5の中央1穴)": ["#####", "#####", "##.##", "#####", "#####"],
    "格子穴40(7x7に9穴)": ["#######", "#.#.#.#", "#######", "#.#.#.#", "#######", "#.#.#.#", "#######"],
}


def holes():
    print("\n## holes: 盤の形ごとの手順の重さ。追う向きは、当てずっぽうで決めるマスが最も少ない向き")
    print("盤 | マス | 答えの数 | 当てずっぽうで決めるマス 下/最少の向き | 覚える対応の数 | 1マスずつ追って対応を調べるタップ")
    for name, rows in [(f"{n}x{n}", rectangle(n, n)) for n in (5, 6, 7)] + list(SHAPES.items()):
        board, chases = prepare(rows)
        least = min(chases, key=lambda ch: ch.s)
        survey = sum(popcount(presses) for presses, _ in least.unit)
        print(f"{name} | {board.n} | {len(board.coset)} | {chases[0].s}/{least.s} | {len(least.table) - 1} | {survey}")
    print("散らした穴(形は 40 通りずつ)")
    print("盤 | マス | 答えが1つの形 | 当てずっぽうで決めるマスの平均 下/最少の向き | 覚える対応の数 最小/中央値/最大 | 1マスずつ追って対応を調べるタップの平均")
    prepared = {}
    for size, count in HOLE_SETS:
        boards = hole_boards(size, count)
        prepared[(size, count)] = boards
        least = [min(chases, key=lambda ch: ch.s) for _, chases in boards]
        print(f"{size}x{size} 穴{count} | {size * size - count} | {pct(not b.kernel for b, _ in boards)} | "
              f"{mean(ch[0].s for _, ch in boards):.1f}/{mean(ch.s for ch in least):.1f} | "
              f"{min(len(ch.table) - 1 for ch in least)}/{st.median(len(ch.table) - 1 for ch in least):.0f}/"
              f"{max(len(ch.table) - 1 for ch in least)} | "
              f"{mean(sum(popcount(p) for p, _ in ch.unit) for ch in least):.0f}")
    print("\n同じ最少の数での比較。各 200 問(散らした穴は 40 通りの形を順に使う)")
    print(HEAD)
    for count in (4, 6, 8, 10, 12):
        for n in (5, 6, 7):
            compare(f"{n}x{n}", [prepare(rectangle(n, n))], count, 200, random.Random(SEED + count))
        for name, rows in SHAPES.items():
            compare(name, [prepare(rows)], count, 200, random.Random(SEED + count))
        for (size, hole), boards in prepared.items():
            compare(f"{size}x{size} 穴{hole}", boards, count, 200, random.Random(SEED + count))


def original():
    print("\n## original: 知られている形のままの手順(いちばん上の段の押し方だけを変え、穴の下のマスは手順で押さない)で消せる割合。各 400 問、向きは下")
    print("盤 | " + " | ".join(f"最少 {count}" for count in (4, 6, 8, 10, 12)))
    targets = [(name, [prepare(rows)]) for name, rows in [("6x6", rectangle(6, 6))] + list(SHAPES.items())]
    for size, hole in HOLE_SETS:
        targets.append((f"{size}x{size} 穴{hole}", hole_boards(size, hole)))
    for name, boards in targets:
        cells = []
        for count in (4, 6, 8, 10, 12):
            rng = random.Random(SEED + count)
            flags = []
            for number in range(400):
                board, chases = boards[number % len(boards)]
                answer = random_minimal(board, count, rng)
                if answer is None:
                    continue
                top = min(r for r, _ in board.cells)
                below = sum(1 << i for i in chases[0].free if board.cells[i][0] != top)
                flags.append(any(not (answer ^ k) & below for k in board.coset))
            cells.append(pct(flags) if len(flags) >= 200 else "-")
        print(f"{name} | " + " | ".join(cells))


def filtered():
    print("\n## filter: 四角い盤のまま、手順に都合の悪い問題だけを選ぶ案。各 2000 問から選ぶ")
    print("盤 | 最少の数 | どの向きでも1回目で消えない | さらに、対応表で消しても最少より多い点が付く(4方向とも)")
    for n in (4, 5, 6, 7):
        board, chases = prepare(rectangle(n, n))
        for count in (4, 6, 8, 10):
            rng = random.Random(SEED + count)
            stuck = worse = made = 0
            for _ in range(2000):
                answer = random_minimal(board, count, rng, 50)
                if answer is None:
                    continue
                made += 1
                results = [chase.solve(board.lights(answer)) for chase in chases]
                if not any(r[4] for r in results):
                    stuck += 1
                    worse += all(popcount(r[3]) > count for r in results)
            if made:
                print(f"{n}x{n} | {count} | {100 * stuck / made:.0f}% | {100 * worse / made:.0f}% (作れた {made} 問)")


PARTS = {"check": check, "rect": rect, "kernel": kernel, "few": few, "holes": holes, "original": original, "filter": filtered}

if __name__ == "__main__":
    for part in sys.argv[1:] or PARTS:
        PARTS[part]()
        sys.stdout.flush()
