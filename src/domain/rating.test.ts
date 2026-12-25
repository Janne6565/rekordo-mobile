import { describe, expect, it } from "bun:test";
import {
  STARS,
  parseRating,
  ratingAfterPress,
  starFill,
  starGlyphs,
  starText,
} from "@/domain/rating";

/** Presses stars one after another, as the row does, and says what each press left behind. */
function press(stars: readonly number[], from: number | null = null): (number | null)[] {
  let rating = from;
  let pressedLast: number | null = null;
  return stars.map((star) => {
    rating = ratingAfterPress(star, rating, pressedLast);
    pressedLast = star;
    return rating;
  });
}

describe("ratingAfterPress", () => {
  it("gives the whole star first and half of it on the second press", () => {
    expect(press([5, 5])).toEqual([5, 4.5]);
  });

  it("does the same on every star, down to half a star", () => {
    for (const star of STARS) expect(press([star, star])).toEqual([star, star - 0.5]);
  });

  /** Otherwise a mis-tap sticks: there is no other way back to unrated. */
  it("clears the rating on the third press, and starts over on the fourth", () => {
    expect(press([4, 4, 4, 4])).toEqual([4, 3.5, null, 4]);
  });

  it("takes another star as a new answer", () => {
    expect(press([5, 5, 3, 3, 5])).toEqual([5, 4.5, 3, 2.5, 5]);
  });

  /**
   * A copy saved at four and a half looks like one that was pressed twice, but nobody has
   * pressed anything yet: the fifth star means five here, not "take the rating away".
   */
  it("fills up a half that was saved earlier rather than clearing it", () => {
    expect(press([5, 5, 5], 4.5)).toEqual([5, 4.5, null]);
  });

  it("takes half a star off a whole rating that was saved earlier", () => {
    expect(press([5], 5)).toEqual([4.5]);
  });
});

describe("starFill", () => {
  const row = (rating: number | null) => STARS.map((star) => starFill(star, rating));

  it("lights the stars that were given, the last one half when it is a half", () => {
    expect(row(3)).toEqual(["full", "full", "full", "empty", "empty"]);
    expect(row(4.5)).toEqual(["full", "full", "full", "full", "half"]);
    expect(row(0.5)).toEqual(["half", "empty", "empty", "empty", "empty"]);
  });

  it("lights nothing on a copy with no rating", () => {
    expect(row(null)).toEqual(["empty", "empty", "empty", "empty", "empty"]);
  });
});

describe("starGlyphs", () => {
  it("lights the stars that were given and leaves the rest hollow", () => {
    expect(starGlyphs(3)).toEqual({ on: "★★★", half: false, off: "☆☆" });
  });

  it("fills all five at the top of the scale", () => {
    expect(starGlyphs(5)).toEqual({ on: "★★★★★", half: false, off: "" });
  });

  it("puts a half star where one was given", () => {
    expect(starGlyphs(4.5)).toEqual({ on: "★★★★", half: true, off: "" });
    expect(starGlyphs(0.5)).toEqual({ on: "", half: true, off: "☆☆☆☆" });
  });

  /**
   * The rule the tiles depend on: an unrated copy draws nothing at all, not five hollow
   * stars. A friend's shelf leans on the same answer for a second reason — the server sends
   * null both for an unrated copy and for an owner who does not share ratings, and the two
   * have to look identical from outside.
   */
  it("draws nothing for a copy with no rating", () => {
    expect(starGlyphs(null)).toBeNull();
    expect(starGlyphs(undefined)).toBeNull();
  });

  /** A zero is not a rating somebody gave, it is the absence of one. */
  it("draws nothing for a zero", () => {
    expect(starGlyphs(0)).toBeNull();
  });

  /** Halves are the whole scale: nobody can give a quarter, so none is drawn. */
  it("rounds anything finer to the nearest half", () => {
    expect(starGlyphs(3.2)).toEqual({ on: "★★★", half: false, off: "☆☆" });
    expect(starGlyphs(3.4)).toEqual({ on: "★★★", half: true, off: "☆" });
    expect(starGlyphs(3.8)).toEqual({ on: "★★★★", half: false, off: "☆" });
  });

  /** Five is the scale, whatever a stray row says. */
  it("never draws more than five", () => {
    expect(starGlyphs(9)).toEqual({ on: "★★★★★", half: false, off: "" });
  });
});

describe("starText", () => {
  it("writes the half star out, so 4.5 cannot be mistaken for 4 or 5", () => {
    expect(starText(4)).toBe("★★★★☆");
    expect(starText(4.5)).toBe("★★★★½");
    expect(starText(5)).toBe("★★★★★");
    expect(starText(2.5)).toBe("★★½☆☆");
  });
});

describe("parseRating", () => {
  it("reads whole and half stars", () => {
    expect(parseRating("4")).toBe(4);
    expect(parseRating("4.5")).toBe(4.5);
    expect(parseRating("0.5")).toBe(0.5);
  });

  /** What a spreadsheet set to German writes when it saves the file. */
  it("reads a decimal comma", () => {
    expect(parseRating("4,5")).toBe(4.5);
  });

  it("takes anything finer to the nearest half", () => {
    expect(parseRating("4.4")).toBe(4.5);
  });

  it("reads nothing out of a cell that holds no rating", () => {
    for (const cell of ["", "0", "-1", "6", "great"]) expect(parseRating(cell)).toBeNull();
  });
});
