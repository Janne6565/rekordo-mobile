import { describe, expect, it } from "bun:test";
import type { ActivityEntry } from "@/api/friends";
import { formatBreakdown, itemsOf, totalOf } from "@/features/friends/activityItems";

describe("totalOf", () => {
  it("adds the records hidden since back to the ones still shared", () => {
    expect(totalOf({ copyCount: 5, hiddenCount: 2 })).toBe(7);
  });

  it("reads a server older than the sheet as before", () => {
    expect(totalOf({ copyCount: 3 })).toBe(3);
    expect(totalOf({})).toBe(1);
  });
});

describe("itemsOf", () => {
  it("uses the records the server sent", () => {
    const entry: ActivityEntry = { copyCount: 2, items: [{ title: "Rumours" }, { title: "Blue" }] };
    expect(itemsOf(entry).map((item) => item.title)).toEqual(["Rumours", "Blue"]);
  });

  it("lets a single line from an older server stand in for its own record", () => {
    const entry: ActivityEntry = { copyCount: 1, title: "Rumours", format: "VINYL", year: 1977 };
    expect(itemsOf(entry)).toEqual([
      expect.objectContaining({ title: "Rumours", format: "VINYL", year: 1977 }),
    ]);
  });

  it("has nothing to list for a grouped line from an older server", () => {
    expect(itemsOf({ copyCount: 7, title: "Rumours" })).toEqual([]);
  });
});

describe("formatBreakdown", () => {
  it("counts each format in the app's own order", () => {
    expect(
      formatBreakdown([
        { format: "CD" },
        { format: "VINYL" },
        { format: "CASSETTE" },
        { format: "VINYL" },
      ]),
    ).toEqual([
      ["VINYL", 2],
      ["CD", 1],
      ["CASSETTE", 1],
    ]);
  });
});
