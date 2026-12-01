import type { ActivityEntry, ActivityItem } from "@/api/friends";
import { ReleaseArt } from "@/components/ReleaseArt";
import { ScrimSheet } from "@/components/ScrimSheet";
import { Sentence } from "@/features/friends/ActivityList";
import { Avatar } from "@/features/friends/Avatar";
import { formatBreakdown, itemsOf, totalOf } from "@/features/friends/activityItems";
import { accent, colors, fonts, ink } from "@/theme/colors";
import type { Format } from "@janne6565/rekordo-shared";
import { FORMAT_LABELS } from "@janne6565/rekordo-shared";
import { useRouter } from "expo-router";
import i18n from "i18next";
import { Check, ChevronRight, EyeOff, Heart, LibraryBig } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

/**
 * The friend activity sheet: what a feed line was about, in full.
 *
 * One sheet for every line about a record. A grouped line (several copies added by hand
 * within two hours) lists each record; a single line shows one large cover. Header and
 * footer are the same in both, so they read as one component. Capped at 90% of the screen;
 * only the list scrolls.
 *
 * Everything comes from the feed entry itself, so there is nothing to wait for.
 */
export function ActivitySheet({
  entry,
  open,
  onClose,
}: {
  readonly entry: ActivityEntry;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { height } = useWindowDimensions();
  const [scrolled, setScrolled] = useState(false);

  const name = entry.actor?.displayName ?? entry.actor?.handle ?? "";
  const handle = entry.actor?.handle ?? null;
  const count = totalOf(entry);
  const grouped = count > 1;
  const items = itemsOf(entry);
  const wish = entry.type === "WISH_ADDED";

  const go = (
    close: (then: () => void) => void,
    params: Record<string, string>,
    record: boolean,
  ) => {
    if (handle === null) return;
    close(() => {
      onClose();
      router.push(
        record
          ? { pathname: "/profiles/[handle]/[open]", params: { handle, ...params } }
          : { pathname: "/profiles/[handle]", params: { handle, ...params } },
      );
    });
  };

  return (
    <ScrimSheet
      open={open}
      onClose={onClose}
      scrimColor={SCRIM}
      sheetStyle={[styles.sheet, { maxHeight: Math.round(height * 0.9) }]}
      design={SHEET_PAD}
    >
      {(close) => (
        <>
          <View style={styles.grabber} />
          <View style={[styles.header, grouped && scrolled && styles.headerScrolled]}>
            <View style={styles.headerRow}>
              <Avatar name={name} uri={entry.actor?.avatarUrl} size={40} />
              <View style={styles.headerText}>
                <Text style={styles.sentence}>
                  <Sentence entry={entry} name={name} count={count} />
                </Text>
                <Text style={styles.when}>{whenOf(entry, items)}</Text>
              </View>
            </View>
            {grouped && items.length > 0 && (
              <View style={styles.pills}>
                {formatBreakdown(items).map(([format, n]) => (
                  <View key={format} style={styles.pill}>
                    <Text style={styles.pillCount}>{n}</Text>
                    <Text style={styles.pillLabel}>{formatLabel(format)}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {grouped ? (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 0)}
              scrollEventThrottle={32}
            >
              {items.map((item, index) => (
                <Row
                  key={item.subjectId ?? index}
                  item={item}
                  last={index === items.length - 1}
                  onPress={
                    handle !== null && item.subjectId
                      ? () => go(close, { open: item.subjectId ?? "" }, true)
                      : undefined
                  }
                />
              ))}
              {(entry.hiddenCount ?? 0) > 0 && (
                <View style={styles.hidden}>
                  <View style={styles.hiddenIcon}>
                    <EyeOff size={15} color={colors.inkMuted} strokeWidth={1.75} />
                  </View>
                  <Text style={styles.hiddenText}>
                    {t("friends.sheet.hidden", { count: entry.hiddenCount ?? 0 })}
                  </Text>
                </View>
              )}
            </ScrollView>
          ) : (
            items[0] !== undefined && <Single entry={entry} item={items[0]} />
          )}

          {handle !== null && (
            <View style={styles.footer}>
              {grouped ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => go(close, {}, false)}
                  style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
                >
                  <LibraryBig size={16} color={colors.ink} strokeWidth={1.8} />
                  <Text style={styles.secondaryText}>{t("friends.sheet.openShelf", { name })}</Text>
                </Pressable>
              ) : (
                <>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      items[0]?.subjectId
                        ? go(
                            close,
                            wish
                              ? { open: items[0].subjectId, tab: "wishlist" }
                              : { open: items[0].subjectId },
                            true,
                          )
                        : go(close, wish ? { tab: "wishlist" } : {}, false)
                    }
                    style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
                  >
                    {wish ? (
                      <Heart size={16} color={colors.onInk} strokeWidth={1.9} />
                    ) : (
                      <LibraryBig size={16} color={colors.onInk} strokeWidth={1.9} />
                    )}
                    <Text style={styles.primaryText} numberOfLines={1}>
                      {t(wish ? "friends.sheet.viewWishlist" : "friends.sheet.viewShelf", { name })}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => go(close, {}, false)}
                    style={styles.profileLink}
                  >
                    <Text style={styles.profileLinkText}>
                      {t("friends.sheet.openProfile", { name })}
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          )}
        </>
      )}
    </ScrimSheet>
  );
}

/** One record of a grouped line: the whole row opens that copy on their shelf. */
function Row({
  item,
  last,
  onPress,
}: {
  readonly item: ActivityItem;
  readonly last: boolean;
  readonly onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <ReleaseArt
        release={{ coverArtUrl: item.coverArtUrl ?? null, format: item.format as Format }}
        style={{ width: 48, height: 48, borderRadius: 3 }}
      />
      <View style={[styles.rowBody, !last && styles.rowDivider]}>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.artistName ? (
            <Text style={styles.rowArtist} numberOfLines={1}>
              {item.artistName}
            </Text>
          ) : null}
          <Text style={styles.rowMeta}>{metaOf(item)}</Text>
        </View>
        {item.occurredAt ? <Text style={styles.rowTime}>{clock(item.occurredAt)}</Text> : null}
        {onPress ? <ChevronRight size={16} color={ink(0.58)} strokeWidth={1.75} /> : null}
      </View>
    </Pressable>
  );
}

/** A single line: one large cover, and for a wish the format it is hunted in. */
function Single({ entry, item }: { readonly entry: ActivityEntry; readonly item: ActivityItem }) {
  const { t, i18n: active } = useTranslation();
  const fulfilled = entry.type === "WISH_FULFILLED";
  const wish = entry.type === "WISH_ADDED";
  const meta = wish ? (item.year?.toString() ?? "") : metaOf(item);

  return (
    <View style={styles.single}>
      <View>
        <ReleaseArt
          release={{ coverArtUrl: item.coverArtUrl ?? null, format: item.format as Format }}
          style={{ width: 184, height: 184, borderRadius: 5 }}
        />
        {fulfilled && (
          <View style={styles.badge}>
            <Check size={15} color={colors.onInk} strokeWidth={2.4} />
          </View>
        )}
      </View>
      <Text style={styles.singleTitle}>{item.title}</Text>
      {item.artistName ? <Text style={styles.singleArtist}>{item.artistName}</Text> : null}
      {meta !== "" && <Text style={styles.singleMeta}>{meta}</Text>}
      {wish && (
        <View style={styles.tag}>
          <Heart size={13} color={colors.inkMuted} strokeWidth={1.9} />
          <Text style={styles.tagText}>
            {item.format
              ? t("friends.sheet.wantedOn", { format: formatLabel(item.format) })
              : t("friends.sheet.anyFormat")}
          </Text>
        </View>
      )}
      {fulfilled && (
        <View style={[styles.tag, styles.tagFound]}>
          <Heart
            size={13}
            color={colors.accentStrong}
            fill={colors.accentStrong}
            strokeWidth={2.1}
          />
          <Text style={[styles.tagText, styles.tagFoundText]}>
            {t("friends.sheet.wasWished")}
            {entry.wishedSince ? (
              <Text style={styles.tagFoundSince}>
                {" "}
                {t("friends.sheet.wishedSince", {
                  date: new Date(entry.wishedSince).toLocaleDateString(active.language, {
                    day: "numeric",
                    month: "long",
                  }),
                })}
              </Text>
            ) : null}
          </Text>
        </View>
      )}
    </View>
  );
}

function formatLabel(format: string): string {
  return FORMAT_LABELS[format as Format] ?? format;
}

function metaOf(item: ActivityItem): string {
  return [item.format ? formatLabel(item.format) : undefined, item.year?.toString()]
    .filter(Boolean)
    .join(" · ");
}

function clock(at: string): string {
  return new Date(at).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" });
}

/** "Today, 14:02" for one record, "Today, 14:02–15:40" for a burst. */
function whenOf(entry: ActivityEntry, items: readonly ActivityItem[]): string {
  const times = items
    .map((item) => item.occurredAt)
    .filter((at): at is string => Boolean(at))
    .map((at) => new Date(at).getTime());
  if (times.length === 0 && entry.occurredAt) times.push(new Date(entry.occurredAt).getTime());
  if (times.length === 0) return "";
  const latest = Math.max(...times);
  const earliest = Math.min(...times);
  const day = dayOf(latest);
  const to = clock(new Date(latest).toISOString());
  if (earliest === latest) return i18n.t("friends.sheet.at", { day, time: to });
  return i18n.t("friends.sheet.span", { day, from: clock(new Date(earliest).toISOString()), to });
}

function dayOf(at: number): string {
  const stamp = new Date(at).toDateString();
  if (stamp === new Date().toDateString()) return i18n.t("time.today");
  if (stamp === new Date(Date.now() - 86_400_000).toDateString()) return i18n.t("time.yesterday");
  return new Date(at).toLocaleDateString(i18n.language, { day: "numeric", month: "long" });
}

const SHEET_PAD = 36;
const SCRIM = "rgba(25,23,19,0.34)";
const MONO = "ui-monospace";

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.paper,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 8,
    shadowColor: colors.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: -8 },
    elevation: 16,
  },
  grabber: {
    alignSelf: "center",
    width: 38,
    height: 5,
    borderRadius: 999,
    backgroundColor: ink(0.18),
    marginBottom: 14,
  },
  header: { paddingTop: 4, paddingHorizontal: 20, paddingBottom: 14 },
  headerScrolled: { borderBottomWidth: 1, borderBottomColor: colors.line },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  headerText: { flex: 1, minWidth: 0, paddingTop: 1 },
  sentence: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.ink },
  when: {
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 16,
    color: colors.inkMuted,
    marginTop: 3,
  },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12, marginLeft: 52 },
  pill: {
    height: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pillCount: { fontFamily: fonts.sans, fontSize: 11.5, fontWeight: "700", color: colors.ink },
  pillLabel: { fontFamily: fonts.sans, fontSize: 11.5, color: colors.inkMuted },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { paddingTop: 4, paddingBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 20,
    paddingRight: 14,
    minHeight: 68,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "stretch",
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flex: 1, minWidth: 0, paddingVertical: 10 },
  rowTitle: { fontFamily: fonts.serif, fontSize: 16.5, lineHeight: 20, color: colors.ink },
  rowArtist: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: "500",
    color: colors.ink,
    opacity: 0.86,
  },
  rowMeta: { fontFamily: fonts.sans, fontSize: 11.5, lineHeight: 15, color: colors.inkMuted },
  rowTime: { fontFamily: MONO, fontSize: 11, fontWeight: "500", color: colors.inkMuted },
  hidden: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 14,
    paddingBottom: 6,
    paddingHorizontal: 20,
  },
  hiddenIcon: { width: 48, alignItems: "center" },
  hiddenText: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17, color: colors.inkMuted },
  single: { alignItems: "center", paddingTop: 10, paddingHorizontal: 20, paddingBottom: 26 },
  badge: {
    position: "absolute",
    right: -9,
    bottom: -9,
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: colors.accent,
    borderWidth: 3,
    borderColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  singleTitle: {
    fontFamily: fonts.serif,
    fontSize: 26,
    lineHeight: 30,
    color: colors.ink,
    marginTop: 20,
    textAlign: "center",
  },
  singleArtist: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink,
    opacity: 0.86,
    marginTop: 4,
    textAlign: "center",
  },
  singleMeta: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.inkMuted,
    marginTop: 2,
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: ink(0.16),
    marginTop: 14,
  },
  tagText: { fontFamily: fonts.sans, fontSize: 12, fontWeight: "500", color: colors.inkMuted },
  tagFound: { borderWidth: 0, backgroundColor: accent(0.1) },
  tagFoundText: { fontWeight: "600", color: colors.accentStrong },
  tagFoundSince: { fontWeight: "400", opacity: 0.85 },
  footer: {
    paddingTop: 14,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  primary: {
    height: 50,
    borderRadius: 999,
    backgroundColor: colors.accent,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryText: { fontFamily: fonts.sans, fontSize: 14.5, fontWeight: "600", color: colors.onInk },
  secondary: {
    height: 48,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: ink(0.16),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryText: { fontFamily: fonts.sans, fontSize: 14.5, fontWeight: "600", color: colors.ink },
  pressed: { opacity: 0.6 },
  profileLink: { marginTop: 12, paddingVertical: 6, alignItems: "center" },
  profileLinkText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
    textDecorationLine: "underline",
    textDecorationColor: ink(0.16),
  },
});
