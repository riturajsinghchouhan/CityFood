// Full-screen "no internet" state. Connectivity is probed with a tiny request (no native
// module needed): reachable = Google's generate_204 or the API host answers at all. The
// overlay is a Modal, so it sits above every screen (including absolutely positioned ones), so an offline cold start shows this instead of the
// location screens that fail without a network.
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Modal, Pressable, StyleSheet, View } from "react-native";
import { WifiOff } from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { API_BASE_URL } from "../../config";
import { useTheme } from "../../theme/ThemeContext";
import Text from "../ui/Text";

const PROBE_TIMEOUT_MS = 4000;
const ONLINE_RECHECK_MS = 15000;
const OFFLINE_RECHECK_MS = 3000;
const PROBE_URLS = ["https://clients3.google.com/generate_204", API_BASE_URL];

async function probe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    await fetch(url, { method: "HEAD", cache: "no-store", signal: controller.signal });
    return true; // any HTTP response means the network works
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function isOnline() {
  const results = await Promise.all(PROBE_URLS.map(probe));
  return results.some(Boolean);
}

export default function NetworkGate() {
  const { colors, isDark } = useTheme();
  const [offline, setOffline] = useState(false);
  const [checking, setChecking] = useState(false);
  const mounted = useRef(true);

  const check = useCallback(async () => {
    const ok = await isOnline();
    if (mounted.current) setOffline(!ok);
    return ok;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, offline ? OFFLINE_RECHECK_MS : ONLINE_RECHECK_MS);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [check, offline]);

  const retry = async () => {
    setChecking(true);
    await check();
    if (mounted.current) setChecking(false);
  };

  if (!offline) return null;
  return (
    <Modal visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {}}>
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={[styles.iconCircle, { backgroundColor: isDark ? "#27272a" : "#fee2e2" }]}>
        <WifiOff size={44} color="#dc2626" />
      </View>
      <Text style={[styles.title, { color: colors.foreground }]}>No internet connection</Text>
      <Text style={[styles.subtitle, { color: isDark ? "#a1a1aa" : "#6b7280" }]}>
        Please check your Wi-Fi or mobile data and try again.
      </Text>
      <Pressable onPress={retry} disabled={checking} style={({ pressed }) => [styles.button, { opacity: pressed || checking ? 0.8 : 1 }]}>
        {checking ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.buttonText}>Retry</Text>}
      </Pressable>
    </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  iconCircle: { width: 96, height: 96, borderRadius: 48, alignItems: "center", justifyContent: "center", marginBottom: 24 },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center", marginBottom: 8 },
  subtitle: { fontSize: 15, textAlign: "center", marginBottom: 32, maxWidth: 300 },
  button: { height: 52, minWidth: 180, borderRadius: 16, backgroundColor: "#dc2626", alignItems: "center", justifyContent: "center", paddingHorizontal: 32 },
  buttonText: { color: "#ffffff", fontWeight: "700", fontSize: 16 },
});
