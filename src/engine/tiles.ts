/** Tile kinds. Each id is also the file name of its face in public/tiles. */
const suit = (name: string) => Array.from({ length: 9 }, (_, i) => `${name}${i + 1}`);

export const KINDS: readonly string[] = [
  ...suit("Man"),
  ...suit("Pin"),
  ...suit("Sou"),
  "Ton", "Nan", "Shaa", "Pei",
  "Haku", "Hatsu", "Chun",
];

export type Kind = string;

/** Tiles match when they are in the same group. Today a group is one kind;
 *  flowers and seasons would share a group if they are added later. */
export function groupOf(kind: Kind): string {
  return kind;
}

export function matches(a: Kind, b: Kind): boolean {
  return groupOf(a) === groupOf(b);
}
