from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[3]


def game_sound_directory(game: str) -> Path:
    return REPOSITORY / "frontend/src/games" / game / "assets/sounds"
