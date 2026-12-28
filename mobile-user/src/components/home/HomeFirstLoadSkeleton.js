// Full-screen Home skeleton for the first load after the app opens.
// Web counterpart: components/user/home/HomeFirstLoadSkeleton.jsx.
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../../theme/ThemeContext";
import { RestaurantGridSkeleton } from "../restaurant/Skeletons";
import { Skeleton } from "../ui";

// Data must stay ready this long, so a refetch after zone detection doesn't flash the page.
const SETTLE_MS = 400;
// Never keep the user stuck on a slow or failing network.
const MAX_WAIT_MS = 8000;

// Module-level: resets only when the app is restarted, not on returning to the Home tab.
let firstLoadDone = false;

export function useFirstLoadSkeleton(ready) {
  const [visible, setVisible] = useState(() => !firstLoadDone);

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => {
      firstLoadDone = true;
      setVisible(false);
    }, MAX_WAIT_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    if (!visible || !ready) return undefined;
    const timer = setTimeout(() => {
      firstLoadDone = true;
      setVisible(false);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [visible, ready]);

  return visible;
}

const onDark = (style) => <Skeleton style={[{ backgroundColor: "rgba(255,255,255,0.15)" }, style]} />;

export default function HomeFirstLoadSkeleton() {
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: isDark ? "#0a0a0a" : "#ffffff" }]}
      accessibilityLabel="Loading home"
    >
      {/* Header, search and fest banner */}
      <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        <View style={styles.spread}>
          <View style={styles.lines}>
            {onDark({ height: 16, width: 112, borderRadius: 999 })}
            {onDark({ height: 12, width: 176, borderRadius: 999 })}
          </View>
          {onDark({ height: 40, width: 40, borderRadius: 999 })}
        </View>
        {onDark({ height: 48, borderRadius: 16 })}
        <View style={styles.fest}>
          {onDark({ height: 16, width: 128, borderRadius: 999 })}
          {onDark({ height: 32, width: 240, borderRadius: 999 })}
          {onDark({ height: 32, width: 176, borderRadius: 999 })}
          <View style={styles.festImages}>
            {onDark({ height: 64, width: 64, borderRadius: 16 })}
            {onDark({ height: 96, width: 96, borderRadius: 32 })}
            {onDark({ height: 64, width: 64, borderRadius: 16 })}
          </View>
        </View>
      </View>

      <View style={styles.body}>
        {/* Categories */}
        <Skeleton style={{ height: 24, width: 224, borderRadius: 999 }} />
        <View style={styles.categories}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={styles.category}>
              <Skeleton style={{ height: 68, width: 68, borderRadius: 999 }} />
              <Skeleton style={{ height: 12, width: 56, borderRadius: 999 }} />
            </View>
          ))}
        </View>

        {/* Hero banner */}
        <Skeleton style={{ height: 160, borderRadius: 28 }} />
        <RestaurantGridSkeleton count={2} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { zIndex: 100, elevation: 100, overflow: "hidden" },
  hero: { backgroundColor: "#2a0f20", paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  lines: { gap: 8 },
  fest: { alignItems: "center", gap: 12, paddingTop: 12 },
  festImages: { flexDirection: "row", alignItems: "flex-end", gap: 20, paddingTop: 16 },
  body: { paddingHorizontal: 16, paddingTop: 16, gap: 20 },
  categories: { flexDirection: "row", gap: 12, overflow: "hidden" },
  category: { alignItems: "center", gap: 8 },
});
