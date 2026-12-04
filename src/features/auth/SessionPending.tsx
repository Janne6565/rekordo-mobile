import { restoreRetried } from "@/store/authSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { colors, fonts, ink } from "@/theme/colors";
import { CloudOff, RotateCw } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * What a screen that needs an account shows while the session is still "unknown".
 *
 * A spinner while the keychain is read and the token exchanged; if that cannot reach the
 * server, a plain "you're offline" with a way to ask again. Never the signed-out screen:
 * the phone may well be signed in, and inviting somebody who is to sign in again reads as
 * having been logged out.
 */
export function SessionPending({ inline = false }: { readonly inline?: boolean }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const offline = useAppSelector((state) => state.auth.offline);

  const body = offline ? (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <CloudOff size={22} color={colors.inkMuted} strokeWidth={1.75} />
      <Text style={styles.title}>{t("session.offline.title")}</Text>
      <Text style={styles.text}>{t("session.offline.body")}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => dispatch(restoreRetried())}
        style={styles.button}
      >
        <RotateCw size={13} color={colors.ink} strokeWidth={2} />
        <Text style={styles.buttonText}>{t("common.tryAgain")}</Text>
      </Pressable>
    </View>
  ) : (
    <ActivityIndicator color={colors.inkSubtle} accessibilityLabel={t("session.checking")} />
  );

  if (inline) return <View style={styles.inline}>{body}</View>;
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <View style={styles.centred}>{body}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  centred: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  inline: { alignItems: "center", paddingVertical: 16 },
  notice: { alignItems: "center", gap: 8, maxWidth: 300 },
  title: {
    fontFamily: fonts.sans,
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
  },
  text: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.inkMuted,
    textAlign: "center",
  },
  button: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: ink(0.14),
  },
  buttonText: { fontSize: 12.5, fontWeight: "600", color: colors.ink },
});
