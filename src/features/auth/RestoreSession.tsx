import { fetchAccount } from "@/api/auth";
import { isRejection, restoreSession } from "@/api/client";
import { syncPushRegistration } from "@/features/notifications/push";
import { useStore } from "@/local/StoreProvider";
import { sessionUnreachable, signedIn, signedOut } from "@/store/authSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useEffect } from "react";
import { AppState } from "react-native";

/** How long a restore may take before the screens stop spinning and say "offline". */
const SLOW_AFTER_MS = 8_000;
/** Retries back off from here to {@link MAX_RETRY_MS} while the server stays out of reach. */
const FIRST_RETRY_MS = 3_000;
const MAX_RETRY_MS = 60_000;

/**
 * Reads the session back out of the keychain when the app starts.
 *
 * It sits at the root rather than on the account screen because the account screen is a
 * tab, and a tab is not mounted until it is opened. Restoring there meant the Friends tab
 * asked whether it was signed in before anything had looked, got "no", and gated its
 * queries off for the rest of the launch — the signed-out screen on a signed-in phone.
 *
 * A bad connection is not a sign-out. While the server cannot be reached the session stays
 * "unknown" and is marked offline, the token stays in the keychain, and the restore tries
 * again — on a backoff, when the app comes back to the foreground, and when somebody
 * presses "try again" (which bumps `restoreAttempt`).
 *
 * Renders nothing: this is a side effect on the session, not a piece of the tree.
 */
export function RestoreSession() {
  const { store } = useStore();
  const dispatch = useAppDispatch();
  const attempt = useAppSelector((state) => state.auth.restoreAttempt);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new attempt restarts the loop.
  useEffect(() => {
    let done = false;
    let running = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let delay = FIRST_RETRY_MS;

    const run = async () => {
      if (done || running) return;
      running = true;
      clearTimeout(retry);
      // Never blocks the UI: the app is fully usable with no account. Screens that need
      // one spin for a moment, then say they are offline if this has not come back.
      const slow = setTimeout(() => dispatch(sessionUnreachable()), SLOW_AFTER_MS);
      try {
        const outcome = await settle();
        if (done) return;
        if (outcome === "unreachable") {
          dispatch(sessionUnreachable());
          retry = setTimeout(() => void run(), delay);
          delay = Math.min(delay * 2, MAX_RETRY_MS);
        } else {
          done = true;
        }
      } finally {
        clearTimeout(slow);
        running = false;
      }
    };

    const settle = async (): Promise<"settled" | "unreachable"> => {
      const session = await restoreSession();
      if (session.kind === "unreachable") return "unreachable";
      if (session.kind === "none") {
        dispatch(signedOut());
        return "settled";
      }
      try {
        const me = await fetchAccount();
        const hasLocalCollection = (await store.listCopies()).length > 0;
        const hasSyncedBefore = (await store.readSyncCursor()) > 0;
        dispatch(signedIn({ user: me, firstSyncPending: hasLocalCollection && !hasSyncedBefore }));
        // Re-hands the server this device's token if the OS has already granted permission.
        // It asks the OS nothing -- a token is reissued on reinstall and after some OS
        // updates, so a device that never re-registers quietly stops being reachable.
        void syncPushRegistration(store);
        return "settled";
      } catch (error) {
        if (!isRejection(error)) return "unreachable";
        dispatch(signedOut());
        return "settled";
      }
    };

    // Coming back to the app is the likeliest moment the connection has come back too.
    const foreground = AppState.addEventListener("change", (next) => {
      if (next === "active") void run();
    });

    void run();

    return () => {
      done = true;
      clearTimeout(retry);
      foreground.remove();
    };
  }, [dispatch, store, attempt]);

  return null;
}
