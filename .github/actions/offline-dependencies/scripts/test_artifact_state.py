from __future__ import annotations

import io
import os
from contextlib import redirect_stdout
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import pytest

from artifact_state import (
    Artifact,
    GitHubClient,
    StateError,
    command_plan,
    compute_repository_key,
    decide_plan,
    ensure_capacity,
)


def artifact(name: str, artifact_id: int = 1) -> Artifact:
    now = datetime.now(timezone.utc)
    return Artifact(
        artifact_id=artifact_id,
        name=name,
        created_at=now.isoformat(),
        expires_at=(now + timedelta(days=7)).isoformat(),
        expired=False,
    )


def write_files(root: Path, files: dict[str, bytes]) -> Path:
    for path, value in files.items():
        file = root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(value)
    return root


@pytest.fixture
def root_layout_repository(tmp_path: Path) -> Path:
    return write_files(
        tmp_path,
        {
            ".github/actions/offline-dependencies/inputs.env": b"test\n",
            "package.json": b'{"packageManager":"bun@1.2.3"}',
            ".node-version": b"24\n",
            "bun.lock": b"lock\n",
            "bunfig.toml": b"[install]\n",
        },
    )


@pytest.fixture
def frontend_layout_repository(tmp_path: Path) -> Path:
    return write_files(
        tmp_path,
        {
            ".github/actions/offline-dependencies/inputs.env": b"test\n",
            "frontend/package.json": b'{"packageManager":"bun@1.2.3"}',
            ".node-version": b"24\n",
            "frontend/bun.lock": b"lock\n",
        },
    )


@pytest.fixture
def reusable_artifact_client():
    class Client:
        def __init__(self) -> None:
            self.requests: list[str] = []

        def artifacts(self, name: str) -> list[Artifact]:
            self.requests.append(name)
            return [artifact(name)]

    return Client()


@pytest.fixture
def filtered_artifact_client():
    client = GitHubClient(api_url="https://api.github.com", repository="org/repo", token="test")
    paths: list[str] = []

    def fetch(path: str) -> object:
        paths.append(path)
        return {"artifacts": []}

    with patch.object(client, "_request_json", side_effect=fetch):
        yield client, paths


@pytest.fixture
def capacity_client(monkeypatch: pytest.MonkeyPatch):
    existing_keys = {"a" * 64, "b" * 64, "c" * 64}

    class Client:
        def __init__(self) -> None:
            self.deleted: list[int] = []

        def delete_artifact(self, artifact_id: int) -> None:
            self.deleted.append(artifact_id)

        def main_sha(self) -> str:
            return "a" * 40

        def open_pull_requests(self) -> list[tuple[int, str]]:
            return []

        def artifacts(self) -> list[Artifact]:
            return [artifact(f"offline-dependencies-{key}.tar.zst") for key in existing_keys]

    class Reader:
        def __init__(self, root: Path) -> None:
            pass

        def fetch_refs(self, main_sha: str, prs: list[tuple[int, str]]) -> bool:
            return True

        def dependency_key(self, sha: str) -> str | None:
            return "a" * 64

    monkeypatch.setattr("repository_refs.RepositoryReader", Reader)
    return Client()


def test_共有依存アーティファクトが無ければPRで再生成すること():
    plan = decide_plan(event_name="pull_request", current_key="a" * 64, artifact_exists=False)

    assert plan.build
    assert plan.retention_days == 90


def test_再利用できるアーティファクトがあれば参照一覧を調べないこと(
    root_layout_repository: Path, reusable_artifact_client
):
    with (
        patch("artifact_state.client_from_environment", return_value=reusable_artifact_client),
        patch.dict(os.environ, {"GITHUB_EVENT_NAME": "pull_request"}),
        redirect_stdout(io.StringIO()),
    ):
        command_plan(root_layout_repository, enforce_capacity=False)

    assert len(reusable_artifact_client.requests) == 1


def test_GitHubへアーティファクト名の完全一致フィルタを送ること(filtered_artifact_client):
    client, paths = filtered_artifact_client

    artifacts = client.artifacts("offline-dependencies-a.tar.zst")

    assert artifacts == []
    assert paths == ["/repos/org/repo/actions/artifacts?per_page=100&page=1&name=offline-dependencies-a.tar.zst"]


def test_新規アーティファクトの作成時だけ容量を調整すること(capacity_client):
    ensure_capacity(capacity_client, Path.cwd(), "d" * 64, None)

    assert len(capacity_client.deleted) == 2


class Testcompute_repository_key:
    class Testfrontendに依存を入れる構成の場合:
        def test_作成済みのアーティファクトと同じキーを作ること(self, frontend_layout_repository: Path):
            key = compute_repository_key(frontend_layout_repository)

            assert key == "367e8d52a2cb4a9f2ce681da983f28075c187b4ab5ca4f49818711732bcb6b0f"

    class Test直下に依存を入れる構成の場合:
        @pytest.mark.parametrize(
            ("path", "contents"),
            [
                (".github/actions/offline-dependencies/inputs.env", b"changed\n"),
                ("package.json", b'{"packageManager":"bun@1.2.4"}'),
                (".node-version", b"26\n"),
                ("bun.lock", b"changed\n"),
                ("bunfig.toml", b"changed\n"),
            ],
            ids=["生成の設定", "Bun のバージョン", "Node のバージョン", "依存の lock", "Bun の設定"],
        )
        def test_入る依存を決めるファイルを変えるとキーが変わること(
            self, root_layout_repository: Path, path: str, contents: bytes
        ):
            original_key = compute_repository_key(root_layout_repository)
            write_files(root_layout_repository, {path: contents})

            key = compute_repository_key(root_layout_repository)

            assert key != original_key

        def test_Bunのバージョン以外のpackage_jsonの変更でキーが変わらないこと(self, root_layout_repository: Path):
            original_key = compute_repository_key(root_layout_repository)
            write_files(root_layout_repository, {"package.json": b'{"name":"changed","packageManager":"bun@1.2.3"}'})

            key = compute_repository_key(root_layout_repository)

            assert key == original_key

        def test_依存のlockが無いリポジトリのキーを作らないこと(self, root_layout_repository: Path):
            (root_layout_repository / "bun.lock").unlink()

            with pytest.raises(StateError, match="missing"):
                compute_repository_key(root_layout_repository)
