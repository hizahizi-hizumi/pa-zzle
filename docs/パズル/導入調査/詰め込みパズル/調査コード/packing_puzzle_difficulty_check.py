"""答えの数と、読むモデルの「行き詰まる」の判断を、別の書き方の解き方で確かめる。

  python3 packing_puzzle_difficulty_check.py 問題.jsonl ...   packing_puzzle_difficulty_pool.py make の出力
"""
import json
import sys

from packing_puzzle_difficulty import (MAX_DEPTH, Board, Random, Reader, answer_rows, count_solutions, dissect, from_rows,
                                       kind_of, make_frame)


def plain_count(rows):
    """ビットも候補の絞り込みも使わず、左上のマスから順に全部のピースを当てて答えを数える。"""
    pieces = {}
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch != "#":
                pieces.setdefault(ch, []).append((r, c))

    def turns(v):
        out = set()
        for _ in range(4):
            v = [(c, -r) for r, c in v]
            a = min(v)
            out.add(tuple(sorted((r - a[0], c - a[1]) for r, c in v)))
        return out

    shapes = {k: turns(v) for k, v in pieces.items()}
    found = set()

    def go(free, left, done):
        if not free:
            found.add(frozenset(done))
            return
        r, c = min(free)
        for k in left:
            for o in shapes[k]:
                m = frozenset((r + a, c + b) for a, b in o)
                if m <= free:
                    go(free - m, [x for x in left if x != k], done + [m])

    go(frozenset(q for v in pieces.values() for q in v), sorted(pieces), [])
    return len(found)


def main():
    n = bad = 0
    for i in range(400):
        H, W, cut = ((5, 5, 3), (5, 6, 4), (6, 6, 6), (6, 7, 7))[i % 4]
        board = make_frame(Random(f"check-frame-{i}"), H, W, cut, i % 3)
        pieces = board and dissect(Random(f"check-cut-{i}"), board)
        if pieces:
            n += 1
            sols = count_solutions(board, [kind_of(board.coords(p)) for p in pieces], limit=10 ** 6, cap=10 ** 7)[0]
            bad += len(sols) != plain_count(answer_rows(board, pieces))
    print("答えの数を別の解き方と比べた盤面", n, "食い違い", bad)
    for path in sys.argv[1:]:
        hits = [r for r in map(json.loads, open(path)) if r["level"] == r["want"]][:20]
        seen = wrong = 0
        for r in hits:
            board, pieces = from_rows(r["rows"])
            reader, memo = Reader(board, pieces), {}
            for t, m in reader.start.cands:
                if reader.refute(reader.start, t, m, MAX_DEPTH, memo):
                    seen += 1
                    rest = [k for j, k in enumerate(reader.kinds) if j != t]
                    wrong += bool(count_solutions(Board(board.H, board.W, board.cells & ~m), rest, limit=1, cap=10 ** 7)[0])
        print(f"L{hits[0]['level']} {len(hits)}問で行き詰まると読んだ置き方", seen, "そのうち本当は答えが残るもの", wrong)


if __name__ == "__main__":
    main()
