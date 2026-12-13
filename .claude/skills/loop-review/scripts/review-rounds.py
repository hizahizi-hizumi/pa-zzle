"""手元の差分の大きさと、変えたファイルの過去の直しから、review-changes を回す回数を決める。

使い方: python3 review-rounds.py <baseRef>

比べる基準は <baseRef> と HEAD の merge-base。作業ツリー（未追跡のファイルを含む）と比べる。

回数の決め方（2026-12 に origin/main の first-parent のマージ約600件で校正）:
  後追いの直しの割合 = 後の15件のマージに、そのPRのコード（テスト以外）を触った直しのPRがあったPRの割合
  - コードを変えない差分（文書・ルール・スキル・テストだけ）: 1回（後追いの直し 1%）
  - コードを変える差分は、行数で 200行まで 1回・600行まで 2回・2000行まで 3回・それより多いと 4回
    （後追いの直し 2% / 18% / 47% / 56%）
  - 直近40件のマージに、同じコードを触った直しのPRがあれば 1回足す
    （同じ行数の幅で 23% / 32% / 74% / 37%）
"""

import re
import subprocess
import sys

HISTORY_MERGES = 40
LINE_STEPS = (200, 600, 2000)
EXCLUDED = re.compile(
    r"(problem-pool[^/]*\.json$|(^|/)(bun|uv)\.lock$|\.(png|webp|jpe?g|svg|mp3|ogg|wav)$|^docs/メモ/)"
)
FIX = re.compile(r"(^fix|直す|修正|戻す|revert|不具合|崩れ|ずれ)", re.IGNORECASE)
PR_NUMBER = re.compile(r"#(\d+)")


def git(*args: str, check: bool = True) -> str:
    result = subprocess.run(["git", *args], capture_output=True, text=True, check=False)
    if check and result.returncode != 0:
        sys.exit(f"ERROR: git {' '.join(args)}: {result.stderr.strip()}")
    return result.stdout


def is_code(path: str) -> bool:
    if ".test." in path or path.startswith(("frontend/src/testing/", "backend/tests/")):
        return False
    return path.startswith(("frontend/src/", "frontend/styles/", "backend/"))


def changed_files(base: str) -> dict[str, int]:
    files: dict[str, int] = {}
    for record in git("diff", "--numstat", "--no-renames", "-z", base).split("\0"):
        if not record:
            continue
        added, deleted, path = record.split("\t", 2)
        if EXCLUDED.search(path):
            continue
        files[path] = 0 if added == "-" else int(added) + int(deleted)
    for path in git("ls-files", "--others", "--exclude-standard", "-z").split("\0"):
        if not path:
            continue
        if EXCLUDED.search(path) or path in files:
            continue
        try:
            with open(path, encoding="utf-8") as f:
                files[path] = sum(1 for _ in f)
        except (UnicodeDecodeError, OSError):
            files[path] = 0
    return files


def recent_fix_prs(code_files: set[str]) -> tuple[list[str], int]:
    if git("rev-parse", "--is-shallow-repository").strip() == "true":
        git("fetch", "--deepen=500", "origin", "main", check=False)
    merges = git(
        "log",
        "origin/main",
        "--first-parent",
        "--merges",
        f"-{HISTORY_MERGES}",
        "--format=%H%x09%s",
    ).splitlines()
    hits: list[str] = []
    for merge in merges:
        sha, subject = merge.split("\t", 1)
        subjects = git(
            "log", "--format=%s", f"{sha}^1..{sha}^2", check=False
        ).splitlines()
        if not any(FIX.search(s) for s in subjects):
            continue
        touched = set(
            git(
                "diff",
                "--name-only",
                "--no-renames",
                "-z",
                f"{sha}^1",
                sha,
                check=False,
            ).split("\0")
        )
        if code_files & touched:
            number = PR_NUMBER.search(subject)
            hits.append(f"#{number.group(1)}" if number else sha[:10])
    return hits, len(merges)


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("usage: review-rounds.py <baseRef>")
    base = git("merge-base", sys.argv[1], "HEAD").strip()
    files = changed_files(base)
    code_files = {path for path in files if is_code(path)}
    lines = sum(files.values())

    if code_files:
        fix_prs, history = recent_fix_prs(code_files)
        rounds = 1 + sum(lines > step for step in LINE_STEPS) + (len(fix_prs) >= 1)
    else:
        fix_prs, history = [], 0
        rounds = 1

    print(f"lines={lines}")
    print(f"files={len(files)}")
    print(f"codeFiles={len(code_files)}")
    print(f"historyMerges={history}")
    print(f"fixPrs={len(fix_prs)}")
    print(f"fixPrList={' '.join(fix_prs)}")
    print(f"rounds={rounds}")


if __name__ == "__main__":
    main()
