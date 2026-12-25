import type { StarFill } from "@/domain/rating";
import { Star, StarHalf } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

/**
 * One star of a rating as an icon: lit, half lit or hollow.
 *
 * The half is the icon set's own left half laid over the hollow star, so the side that was
 * not given keeps its outline and the row keeps its width.
 */
export function RatingStar({
  fill,
  size,
  lit,
  hollow,
}: {
  readonly fill: StarFill;
  readonly size: number;
  /** The colour of what was given. */
  readonly lit: string;
  /** The outline of what was not. */
  readonly hollow: string;
}) {
  const full = fill === "full";
  return (
    <View>
      <Star
        size={size}
        strokeWidth={1.5}
        color={full ? lit : hollow}
        fill={full ? lit : "transparent"}
      />
      {fill === "half" && (
        <View style={StyleSheet.absoluteFill}>
          <StarHalf size={size} strokeWidth={1.5} color={lit} fill={lit} />
        </View>
      )}
    </View>
  );
}
