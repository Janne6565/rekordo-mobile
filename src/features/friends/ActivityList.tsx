import type { ActivityEntry } from "@/api/friends";
import { ReleaseArt } from "@/components/ReleaseArt";
import { Skeleton } from "@/components/Skeleton";
import { formatRelativeTime } from "@/domain/relativeTime";
import { ActivitySheet } from "@/features/friends/ActivitySheet";
import { Avatar } from "@/features/friends/Avatar";
import { EmptyPanel } from "@/features/friends/EmptyPanel";
import { itemsOf, totalOf } from "@/features/friends/activityItems";
import { colors, fonts } from "@/theme/colors";
import type { Format } from "@janne6565/rekordo-shared";
import { FORMAT_LABELS } from "@janne6565/rekordo-shared";
import { useRouter } from "expo-router";
import i18n from "i18next";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";

/**
 * The activity panel of 15a.
 *
 * Grouped under day headings rather than shown as one stream: a feed of a dozen records is
 * read as "what happened yesterday", not as a timeline.
 */
export function ActivityList({
  entries,
  loading,
}: { readonly entries: readonly ActivityEntry[]; readonly loading: boolean }) {
  const { t, i18n } = useTranslation();
  // The line the sheet shows stays put while the sheet plays its exit, so it is kept apart
  // from whether the sheet is open.
  const [selected, setSelected] = useState<ActivityEntry | null>(null);
  const [open, setOpen] = useState(false);

  if (loading) {
    return (
      <View style={styles.list}>
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} style={styles.skeleton} />
        ))}
      </View>
    );
  }

  if (entries.length === 0) {
    return <EmptyPanel title={t("friends.feedEmpty.title")} body={t("friends.feedEmpty.body")} />;
  }

  return (
    <View style={styles.list}>
      {groupByDay(entries, i18n.language).map(([label, rows]) => (
        <View key={label}>
          <Text style={styles.dayLabel}>{label}</Text>
          {rows.map((entry) => (
            <Entry
              key={entry.id}
              entry={entry}
              onOpen={() => {
                setSelected(entry);
                setOpen(true);
              }}
            />
          ))}
        </View>
      ))}
      {selected !== null && (
        <ActivitySheet entry={selected} open={open} onClose={() => setOpen(false)} />
      )}
    </View>
  );
}

function Entry({ entry, onOpen }: { readonly entry: ActivityEntry; readonly onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const name = entry.actor?.displayName ?? entry.actor?.handle ?? "";
  const count = totalOf(entry);
  const handle = entry.actor?.handle ?? null;
  const destination = destinationOf(entry);
  // Every line about a record opens the sheet; an accepted request has no record and goes
  // straight to the person.
  const opensSheet = isAboutARecord(entry) || count > 1;
  const titles = count > 1 ? titlesLine(entry, count) : null;

  return (
    <Pressable
      // A line whose actor never claimed a handle and has no record to show has nowhere to
      // go — there is no page for a person without one — so it stays an inert row rather
      // than a tap that lands nowhere.
      disabled={handle === null && !opensSheet}
      accessibilityRole={handle === null && !opensSheet ? "text" : "button"}
      onPress={() => {
        if (opensSheet) {
          onOpen();
          return;
        }
        if (handle !== null) {
          router.push({
            pathname: "/profiles/[handle]",
            params: destination === "wishlist" ? { handle, tab: "wishlist" } : { handle },
          });
        }
      }}
      style={({ pressed }) => [styles.entry, pressed && styles.entryPressed]}
    >
      <Avatar name={name} uri={entry.actor?.avatarUrl} size={24} />
      <View style={styles.entryText}>
        <Text style={styles.line}>
          <Sentence entry={entry} name={name} count={count} />
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {titles ??
            [
              entry.artistName,
              entry.format ? FORMAT_LABELS[entry.format as Format] : undefined,
              entry.year?.toString(),
              entry.occurredAt
                ? formatRelativeTime(new Date(entry.occurredAt).getTime(), i18n.language)
                : undefined,
            ]
              .filter(Boolean)
              .join(" · ")}
        </Text>
        {/*
         * What the tap does, written out. A line about a record opens the detail sheet,
         * which lists exactly these records and links on to their shelf or wishlist.
         * Plain text, not a button of its own: the whole row is the target.
         */}
        {handle !== null && (
          <Text style={styles.seeAll}>
            {count > 1 ? t("friends.seeAll", { count }) : t(`friends.action.${destination}`)}
          </Text>
        )}
      </View>
      {/*
       * The sleeve closes the line rather than opening it: the row reads as a sentence
       * about a person, and the record it is about belongs at its end.
       *
       * Only where there is one. An accepted friendship is about nobody's record: the
       * server sends it with no title, no format and no cover, so what used to sit here was
       * a format silhouette standing in for a record that does not exist.
       *
       * Never a bare image otherwise: four covers in ten are a 404 at the archive, so this
       * falls back to the format silhouette like every other tile in the app.
       */}
      {isAboutARecord(entry) &&
        (count > 1 && stackOf(entry).length > 1 ? (
          <CoverStack sleeves={stackOf(entry)} more={count - stackOf(entry).length} />
        ) : (
          <ReleaseArt
            release={{ coverArtUrl: entry.coverArtUrl ?? null, format: entry.format as Format }}
            style={{ width: 48, height: 40, borderRadius: 6 }}
          />
        ))}
    </Pressable>
  );
}

/**
 * The second line of a grouped entry: the first two titles and how many more.
 *
 * It used to repeat the first record's artist and format, which read as if every record
 * in the burst were that artist on that format. A server older than the detail sheet
 * sends no titles, and the line then keeps that old meta rather than showing nothing.
 */
function titlesLine(entry: ActivityEntry, count: number): string | null {
  const titles = itemsOf(entry)
    .map((item) => item.title)
    .filter((title): title is string => Boolean(title))
    .slice(0, 2);
  if (titles.length === 0) return null;
  const more = count - titles.length;
  const joined = titles.join(", ");
  return more > 0 ? i18n.t("friends.titlesMore", { titles: joined, count: more }) : joined;
}

interface Sleeve {
  readonly coverArtUrl: string | null;
  readonly format?: Format;
}

/**
 * Up to three sleeves for a grouped line, newest in front.
 *
 * Read from the line's records where the server sends them, so a record without a cover
 * still takes its place as its format silhouette; an older server sends only the cover
 * URLs it found.
 */
function stackOf(entry: ActivityEntry): Sleeve[] {
  const items = itemsOf(entry);
  if (items.length > 0) {
    return items.slice(0, 3).map((item) => ({
      coverArtUrl: item.coverArtUrl ?? null,
      format: item.format as Format | undefined,
    }));
  }
  return (entry.collapsedCovers ?? []).slice(0, 3).map((url) => ({ coverArtUrl: url }));
}

/**
 * The fan of sleeves beside a grouped line, as the web draws it: the newest in front, the
 * others peeking out behind it, so the row says "several records" before it is read.
 */
function CoverStack({
  sleeves,
  more,
}: { readonly sleeves: readonly Sleeve[]; readonly more: number }) {
  return (
    <View style={styles.stack}>
      {sleeves.map((sleeve, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: the stack is fixed and never reordered
          key={index}
          style={[styles.stackSleeve, { left: index * 6, zIndex: sleeves.length - index }]}
        >
          {/* Flat covers, not format marks. The mark is a cover with a record leaning out
              and drop shadows sized for a 44px tile; three of them overlapped at 33px piled
              those shadows into dark edges and a grey halo round the count. */}
          <ReleaseArt
            release={sleeve}
            variant="bleed"
            style={{ width: 33, height: 33, borderRadius: 4 }}
          />
        </View>
      ))}
      {/* How many more the fan leaves out, so seven never reads as three. */}
      {more > 0 && (
        <View style={styles.stackMore}>
          <Text style={styles.stackMoreText}>+{more}</Text>
        </View>
      )}
    </View>
  );
}

/**
 * Whether the line has a record in it at all.
 *
 * `FRIENDSHIP_ACCEPTED` is the one type the server stores with no release attached; the
 * title check is there for the same line arriving hollow for any other reason, since a
 * sleeve for a record with no name is the same empty box either way.
 */
function isAboutARecord(entry: ActivityEntry): boolean {
  return entry.type !== "FRIENDSHIP_ACCEPTED" && (entry.title ?? "") !== "";
}

/**
 * Where a line takes you.
 *
 * A wish that was *added* is on their wishlist; a wish that was *fulfilled* has moved off
 * it onto the shelf, so it sends you where the record now is rather than where it was.
 * Everything else — a copy added, a friendship accepted — is the shelf or the person, and
 * both live at the profile.
 */
function destinationOf(entry: ActivityEntry): "wishlist" | "shelf" | "profile" {
  if ((entry.copyCount ?? 1) > 1) return "shelf";
  if (entry.type === "WISH_ADDED") return "wishlist";
  if (entry.type === "FRIENDSHIP_ACCEPTED") return "profile";
  return "shelf";
}

/**
 * The line itself, written with Trans rather than assembled from fragments — German has to
 * be free to put the name, the verb and the title in German order.
 */
export function Sentence({
  entry,
  name,
  count,
}: { readonly entry: ActivityEntry; readonly name: string; readonly count: number }) {
  const person = <Text style={styles.strong}>{name}</Text>;
  const title = <Text style={styles.strong}>{entry.title}</Text>;

  if (count > 1) {
    return (
      <Trans
        i18nKey="friends.line.addedMany"
        values={{ name, count }}
        components={{ person, title: <Text /> }}
      />
    );
  }
  const key =
    entry.type === "WISH_ADDED"
      ? "friends.line.wishAdded"
      : entry.type === "WISH_FULFILLED"
        ? "friends.line.wishFulfilled"
        : entry.type === "FRIENDSHIP_ACCEPTED"
          ? // The one line both people in it can read, and the server draws the *other*
            // one on it either way, so the sentence is what changes sides.
            entry.byViewer
            ? "friends.line.acceptedByYou"
            : "friends.line.accepted"
          : "friends.line.added";
  return (
    <Trans i18nKey={key} values={{ name, title: entry.title }} components={{ person, title }} />
  );
}

/**
 * Day buckets from the reader's own clock.
 *
 * Deliberately not computed on the server: "today" depends on where the person reading is,
 * and a feed bucketed in UTC puts a European's evening into tomorrow.
 */
function groupByDay(
  entries: readonly ActivityEntry[],
  language: string,
): [string, ActivityEntry[]][] {
  const days = new Map<string, ActivityEntry[]>();
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86_400_000).toDateString();

  for (const entry of entries) {
    const when = entry.occurredAt ? new Date(entry.occurredAt) : new Date();
    const stamp = when.toDateString();
    const label =
      stamp === today
        ? relativeDay(0, language)
        : stamp === yesterday
          ? relativeDay(-1, language)
          : when.toLocaleDateString(language, { day: "numeric", month: "long" });
    days.set(label, [...(days.get(label) ?? []), entry]);
  }
  return [...days.entries()];
}

/**
 * Translated rather than derived from `Intl.RelativeTimeFormat`, which Hermes does not
 * implement — see `@/domain/relativeTime`. Two words are not worth a polyfill.
 */
function relativeDay(offset: number, language: string): string {
  return i18n.t(offset === 0 ? "time.today" : "time.yesterday", { lng: language });
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  skeleton: { height: 56, borderRadius: 14, marginBottom: 8 },
  dayLabel: {
    fontFamily: fonts.sans,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    color: colors.inkSubtle,
    marginTop: 16,
    marginBottom: 6,
  },
  entry: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  entryPressed: { opacity: 0.6 },
  entryText: { flex: 1, minWidth: 0 },
  line: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19, color: colors.ink },
  strong: { fontWeight: "700" },
  meta: { fontFamily: fonts.sans, fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  stack: { width: 48, height: 40, position: "relative" },
  stackMore: {
    position: "absolute",
    right: -4,
    bottom: -6,
    zIndex: 10,
    height: 18,
    minWidth: 22,
    paddingHorizontal: 5,
    borderRadius: 999,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  stackMoreText: {
    fontFamily: "ui-monospace",
    fontSize: 10,
    fontWeight: "500",
    color: colors.inkMuted,
  },
  stackSleeve: {
    position: "absolute",
    top: 2,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.paper,
    backgroundColor: colors.paper,
  },
  seeAll: {
    fontFamily: fonts.sans,
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
    marginTop: 4,
  },
});
