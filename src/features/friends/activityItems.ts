import type { ActivityEntry, ActivityItem } from "@/api/friends";

/**
 * How many records the line is about, the ones hidden since included: what the friend did.
 * `copyCount` counts only those still shared, which is what older clients read.
 */
export function totalOf(entry: ActivityEntry): number {
  return (entry.copyCount ?? 1) + (entry.hiddenCount ?? 0);
}

/**
 * The records to draw. A server older than the sheet sends no items: a single line then
 * stands in for its own record, and a grouped one shows only its header and footer.
 */
export function itemsOf(entry: ActivityEntry): ActivityItem[] {
  if (entry.items && entry.items.length > 0) return entry.items;
  if (totalOf(entry) > 1 || !entry.title) return [];
  return [
    {
      title: entry.title,
      artistName: entry.artistName,
      releaseId: entry.releaseId,
      format: entry.format,
      year: entry.year,
      coverArtUrl: entry.coverArtUrl,
      occurredAt: entry.occurredAt,
    },
  ];
}

/** Count per format, in the order the app lists formats; unknown formats last. */
export function formatBreakdown(items: readonly ActivityItem[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.format ?? "OTHER";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const rank = (format: string) => {
    const at = FORMAT_ORDER.indexOf(format);
    return at === -1 ? FORMAT_ORDER.length : at;
  };
  return [...counts.entries()].sort(([a], [b]) => rank(a) - rank(b));
}

const FORMAT_ORDER = ["VINYL", "CD", "CASSETTE", "DIGITAL", "OTHER"];
