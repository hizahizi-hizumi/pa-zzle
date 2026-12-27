import path from "node:path";

const REPOSITORY = path.resolve(import.meta.dirname, "../../..");

export function gameSoundDirectory(game: string): string {
  return path.join(REPOSITORY, "frontend/src/games", game, "assets/sounds");
}
