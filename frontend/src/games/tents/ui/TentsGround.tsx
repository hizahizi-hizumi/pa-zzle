import { campColorStyle } from "@/games/tents/ui/camp-colors";

/** 盤面の外の野原。盤面で草の絵を使うので、地には何も描かない。 */
export function TentsGround() {
  return (
    <div className="size-full bg-(--camp-meadow)" style={campColorStyle} />
  );
}
