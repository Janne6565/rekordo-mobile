import { starGlyphs, starText } from "@/domain/rating";
import { colors, ink } from "@/theme/colors";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";

/**
 * One record in a grid of them — your shelf, and a friend's.
 *
 * The artwork arrives as an element rather than as data, because the two callers resolve it
 * in genuinely different ways: your own shelf has the release, the copy's own photos and
 * its catalogue-art flag to weigh up, while a friend's has one URL the server decided on.
 * Sharing the resolution would mean inventing a shape that fits neither; sharing the tile
 * shares what was actually duplicated — the geometry, the type and the truncation.
 *
 * `style` is the caller's, because the containers differ for a good reason: the shelf is a
 * FlatList that has to window thousands of rows, and a friend's is a short wrapping column
 * inside a ScrollView, where a nested list would be worse than the duplication.
 */
export function CopyTile({
  art,
  title,
  subtitle,
  rating,
  onPress,
  style,
}: {
  readonly art: ReactNode;
  readonly title: string;
  readonly subtitle: string;
  /**
   * Screen 25a — the rating as a third line under the meta.
   *
   * Null or absent draws nothing at all, which is the rule rather than a shortcut: most
   * shelves are rated in patches, and a grid where every third tile carries five hollow
   * stars reads as a list of things you have not got round to.
   */
  readonly rating?: number | null;
  readonly onPress?: () => void;
  readonly style?: ViewStyle;
}) {
  const content = (
    <>
      {art}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {subtitle}
      </Text>
      <TileRating rating={rating ?? null} />
    </>
  );

  // Optional because a tile with nowhere to go should not answer to a press — a control
  // that does nothing is worse than no control.
  return onPress === undefined ? (
    <View style={style}>{content}</View>
  ) : (
    <Pressable accessibilityRole="button" onPress={onPress} style={style}>
      {content}
    </Pressable>
  );
}

/**
 * The glyphs come from `starGlyphs`: a friend's shelf and your own draw the same stars, and
 * rounding them in two places is how the two end up disagreeing about what a 3 looks like.
 */
function TileRating({ rating }: { readonly rating: number | null }) {
  const stars = starGlyphs(rating);
  // Drawn only when there is a rating -- a grid where every third tile carries five hollow
  // stars reads as a list of things you have not got round to -- but the *line* is always
  // there. Reserving it makes every tile the same height, which is what lets the shelf be
  // arranged: a virtualised grid cannot measure rows it has never laid out, so one
  // measured tile has to answer for all of them. It also stops a row of three from
  // standing taller than its neighbours because one record happens to be rated.
  if (stars === null) return <Text style={[styles.rating, styles.glyph]}> </Text>;
  return (
    // Named, because a half star is two glyphs on top of each other and would be read out as
    // both. A view with nothing but a name is folded into its parent unless told otherwise.
    <View
      style={[styles.rating, styles.ratingRow]}
      collapsable={false}
      accessibilityLabel={starText(rating ?? 0)}
    >
      <Text style={[styles.glyph, styles.ratingOn]} numberOfLines={1}>
        {stars.on}
      </Text>
      {stars.half && (
        <View style={styles.half}>
          <Text style={[styles.glyph, styles.halfGlyph, styles.ratingOff]}>☆</Text>
          <View style={styles.halfOn}>
            <Text style={[styles.glyph, styles.halfGlyph, styles.ratingOn, styles.halfOnGlyph]}>
              ★
            </Text>
          </View>
        </View>
      )}
      <Text style={[styles.glyph, styles.ratingOff]} numberOfLines={1}>
        {stars.off}
      </Text>
    </View>
  );
}

const STAR_GAP = 1.5;

const styles = StyleSheet.create({
  title: { fontSize: 11.5, fontWeight: "600", marginTop: 6, color: colors.ink },
  subtitle: { fontSize: 10.5, color: colors.inkMuted },
  rating: { marginTop: 3 },
  ratingRow: { flexDirection: "row" },
  glyph: { fontSize: 10, lineHeight: 13, letterSpacing: STAR_GAP },
  ratingOn: { color: colors.accent },
  ratingOff: { color: ink(0.2) },
  // The gap is a margin here rather than letter spacing, which counts towards the glyph's
  // width: half of that would be a little more than half a star.
  half: { marginRight: STAR_GAP },
  halfGlyph: { letterSpacing: 0 },
  halfOn: { position: "absolute", top: 0, bottom: 0, left: 0, width: "50%", overflow: "hidden" },
  // Wider than the box that cuts it, or the text would be laid out in half a star's width.
  halfOnGlyph: { width: 64 },
});
