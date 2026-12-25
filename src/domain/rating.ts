/**
 * Ratings: half a star to five, in halves, or null for a copy nobody has rated.
 *
 * What a press makes of a rating and what a spreadsheet's rating is read as both end up as
 * a value in the collection, so the two apps may not disagree about either.
 *
 * Mirrored verbatim in rekordo-frontend; keep the two in step.
 */

/** The row, counted the way a person counts it. */
export const STARS = [1, 2, 3, 4, 5] as const;

export type StarFill = "full" | "half" | "empty";

/** The rating as it is drawn. Halves are as fine as it gets, whatever a stray row says. */
export function nearestHalf(rating: number): number {
  return Math.min(STARS.length, Math.max(0, Math.round(rating * 2) / 2));
}

/** How much of one star a rating lights. */
export function starFill(star: number, rating: number | null | undefined): StarFill {
  const given = nearestHalf(rating ?? 0);
  if (star <= given) return "full";
  return star - 0.5 === given ? "half" : "empty";
}

/**
 * What a press on a star makes of the rating: the whole star, then half of it, then none.
 *
 * The third press is there because a mis-tap would otherwise stick. It only clears when the
 * star was also the one pressed just before: a copy saved at four and a half looks exactly
 * like one that got there by two presses, and the first press on its fifth star means five.
 */
export function ratingAfterPress(
  star: number,
  rating: number | null,
  pressedLast: number | null,
): number | null {
  if (rating === star) return star - 0.5;
  return rating === star - 0.5 && pressedLast === star ? null : star;
}

/**
 * A rating as the runs of glyphs that draw it, with a half star between them or not.
 *
 * Glyphs rather than five icon components, everywhere it is read-only and small: at the
 * sizes these appear in, a stroked star is a shape with a weight to it, and fifteen of them
 * per row of tiles is a lot of drawing for something the eye takes in as a bar. No font can
 * be trusted to have a half star, so that one is left to the caller to draw.
 *
 * Null in, null out, and the callers draw nothing rather than five hollow stars. That is
 * the rule rather than a shortcut: most shelves are rated in patches, and a grid where
 * every third tile carries a row of empty glyphs reads as a list of things you have not got
 * round to. On somebody else's shelf it also happens to be the only honest answer — the
 * server sends null both for an unrated copy and for an owner who does not share ratings,
 * and the two are meant to look the same from outside.
 */
export function starGlyphs(
  rating: number | null | undefined,
): { on: string; half: boolean; off: string } | null {
  const given = nearestHalf(rating ?? 0);
  if (given === 0) return null;

  const full = Math.floor(given);
  const half = given > full;
  return { on: "★".repeat(full), half, off: "☆".repeat(STARS.length - Math.ceil(given)) };
}

const WRITTEN: Record<StarFill, string> = { full: "★", half: "½", empty: "☆" };

/** The same row where only text will do, with the half star written out: "★★★★½". */
export function starText(rating: number): string {
  return STARS.map((star) => WRITTEN[starFill(star, rating)]).join("");
}

/**
 * A rating out of a spreadsheet, or null when the cell does not hold one.
 *
 * Reads "4,5" as well as "4.5": a spreadsheet set to German writes the comma.
 */
export function parseRating(text: string): number | null {
  const rating = Math.round(Number.parseFloat(text.replace(",", ".")) * 2) / 2;
  return rating >= 0.5 && rating <= STARS.length ? rating : null;
}
