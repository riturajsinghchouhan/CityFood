// Port of components/user/home/HomeRestaurantCard.jsx: Home's restaurant card. A large
// auto-sliding dish photo with name/price chip, bookmark and dots, then name + rating,
// time line and offer. No ordering from the card. Closed or unavailable cards render grey.
import { router } from "expo-router";
import { BadgePercent, Bookmark, Star, Timer, Zap } from "lucide-react-native";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { getOutletTimingsByRestaurantId } from "../../api/restaurants";
import { useTheme } from "../../theme/ThemeContext";
import AppImage from "../ui/AppImage";
import Text from "../ui/Text";
import RestaurantImageCarousel, {
  FOOD_IMAGES,
  RestaurantCarouselStateProvider,
  resolveItemOffer,
} from "./RestaurantImageCarousel";
import { getRestaurantAvailabilityStatus } from "./restaurantAvailability";

export function resolveRestaurantSlug(restaurant, index = 0) {
  const nameStr = typeof restaurant?.name === "string" ? restaurant.name.trim() : "";
  const fallback =
    nameStr ||
    (typeof restaurant?.restaurantName === "string" ? restaurant.restaurantName.trim() : "") ||
    String(restaurant?.slug || restaurant?.id || restaurant?._id || `restaurant-${index}`);
  return typeof restaurant?.slug === "string" && restaurant.slug.trim()
    ? restaurant.slug.trim()
    : fallback.toLowerCase().replace(/\s+/g, "-");
}

function resolveHeadlineOffer(restaurant) {
  if (typeof restaurant?.offer === "string" && restaurant.offer.trim()) return restaurant.offer.trim();
  const offers = Array.isArray(restaurant?.offers) ? restaurant.offers : [];
  const best = offers.reduce((acc, o) => (!acc || Number(o.discountValue) > Number(acc.discountValue) ? o : acc), null);
  if (best) {
    const value = Number(best.discountValue) || 0;
    const isFlat = String(best.discountType || "").toUpperCase() === "FLAT";
    if (best.title) return best.title;
    if (value > 0) return isFlat ? `Flat ₹${value} off` : `${value}% off`;
  }
  if (Number(restaurant?.discount) > 0) return `${restaurant.discount}% off`;
  return null;
}

function buildPreviewItems(restaurant) {
  const source =
    Array.isArray(restaurant?.previewItems) && restaurant.previewItems.length > 0
      ? restaurant.previewItems
      : Array.isArray(restaurant?.recommendedItems)
        ? restaurant.recommendedItems
        : [];
  return source
    .filter((item) => item?.name)
    .map((item, idx) => {
      const price = Number(item.price) || 0;
      const offer = resolveItemOffer(restaurant, { ...item, id: item.id || item._id, price });
      const finalPrice = offer ? offer.discountedPrice : price;
      const raw = item.image || item.imageUrl;
      return {
        id: item.id || item._id,
        name: item.name,
        image: typeof raw === "string" && raw.trim() ? raw.trim() : FOOD_IMAGES[idx % FOOD_IMAGES.length],
        foodType: item.foodType,
        finalPrice,
      };
    });
}

// hooks/user/useDeferredOutletTimings.js: the web fetched timings when the card neared the
// viewport; FlatList only mounts cards near the viewport, so fetching on mount is equivalent.
const outletTimingsCache = new Map();
function useDeferredOutletTimings(restaurantId, initialTimings) {
  const id = restaurantId ? String(restaurantId) : "";
  const [fetched, setFetched] = useState(() => (id && outletTimingsCache.has(id) ? outletTimingsCache.get(id) : null));
  useEffect(() => {
    if (initialTimings != null) {
      if (id) outletTimingsCache.set(id, initialTimings);
      return undefined;
    }
    if (!id || outletTimingsCache.has(id)) return undefined;
    let cancelled = false;
    getOutletTimingsByRestaurantId(id)
      .then((res) => {
        const timings = res?.data?.outletTimings || null;
        outletTimingsCache.set(id, timings);
        if (!cancelled && timings) setFetched(timings);
      })
      .catch(() => outletTimingsCache.set(id, null));
    return () => {
      cancelled = true;
    };
  }, [id, initialTimings]);
  return initialTimings ?? fetched;
}

function DishSlider({ items, width, height, autoPlay, onSelect }) {
  const scrollRef = useRef(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!autoPlay || !width || items.length <= 1) return undefined;
    const timer = setTimeout(() => {
      const next = (active + 1) % items.length;
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
      setActive(next);
    }, 4000);
    return () => clearTimeout(timer);
  }, [autoPlay, active, width, items.length]);

  return (
    <View style={{ height }}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => width && setActive(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {items.map((item) => {
          const vegColor = item.foodType === "Veg" ? "#00a63e" : "#dc2626";
          return (
            <Pressable key={item.id || item.name} onPress={() => onSelect(item.id)} style={{ width, height }}>
              <AppImage src={item.image} width={width || 360} style={StyleSheet.absoluteFill} fallbackSrc={FOOD_IMAGES[0]} />
              <View style={styles.chipRow}>
                <View style={styles.chip}>
                  {item.foodType ? (
                    <View style={[styles.vegBox, { borderColor: vegColor }]}>
                      <View style={[styles.vegDot, { backgroundColor: vegColor }]} />
                    </View>
                  ) : null}
                  <Text numberOfLines={1} style={[styles.chipText, styles.chipName]}>
                    {item.name}
                  </Text>
                  <Text style={styles.chipText}>· ₹{Math.round(item.finalPrice)}</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {items.length > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {items.map((item, i) => (
            <View key={item.id || item.name} style={[styles.dot, i === active && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * restaurant: list API restaurant. index: position (slug fallback, entrance delay, image priority).
 * isOutOfService: grey out (zone out of service). isFavorite(slug) → bool.
 * onToggleFavorite(restaurant, slug, favorite): bookmark tap (web passed the click event first).
 * animateEntrance: fade-in-up on mount.
 */
function HomeRestaurantCard({ restaurant, index = 0, isOutOfService = false, isFavorite, onToggleFavorite, animateEntrance = false }) {
  const { colors, isDark } = useTheme();
  const isBanned = Boolean(
    restaurant?.isBanned === true ||
      restaurant?.status === "banned" ||
      (restaurant?.status === "rejected" && /disabled by admin|banned/i.test(restaurant?.rejectionReason || "")),
  );
  const outletTimings = useDeferredOutletTimings(restaurant?.mongoId, restaurant?.outletTimings ?? null);
  const raw = getRestaurantAvailabilityStatus({ ...restaurant, outletTimings: outletTimings ?? restaurant?.outletTimings }, new Date());
  const availability = isBanned ? { ...raw, isOpen: false, closingCountdownLabel: null } : raw;

  const slug = resolveRestaurantSlug(restaurant, index);
  const favorite = !isBanned && typeof isFavorite === "function" ? isFavorite(slug) : false;
  const previewItems = useMemo(() => buildPreviewItems(restaurant), [restaurant]);
  const headlineOffer = useMemo(() => resolveHeadlineOffer(restaurant), [restaurant]);
  const cuisineText =
    (Array.isArray(restaurant?.cuisines) && restaurant.cuisines.length > 0
      ? restaurant.cuisines.slice(0, 2).join(", ")
      : restaurant?.cuisine) || "";
  const metaParts = [restaurant?.deliveryTime, restaurant?.distance, cuisineText].filter(Boolean);

  const [entrance] = useState(() => new Animated.Value(animateEntrance ? 0 : 1));
  useEffect(() => {
    if (!animateEntrance) return;
    Animated.timing(entrance, { toValue: 1, duration: 500, delay: Math.min(index, 9) * 50, useNativeDriver: true }).start();
  }, [animateEntrance, entrance, index]);

  const openRestaurant = (itemId) => {
    if (isBanned) return;
    router.push({ pathname: "/restaurants/[slug]", params: itemId ? { slug, highlightItemId: String(itemId) } : { slug } });
  };

  const grey = isBanned || isOutOfService || !availability.isOpen;

  const [mediaWidth, setMediaWidth] = useState(0);
  const mediaHeight = mediaWidth ? Math.round((mediaWidth * 10) / 16) : 200;

  return (
    <Animated.View
      style={{
        opacity: entrance,
        transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
      }}
    >
      <RestaurantCarouselStateProvider>
        <Pressable
          onPress={() => openRestaurant()}
          disabled={isBanned}
          style={[
            styles.card,
            {
              backgroundColor: isDark ? "#1a1a1a" : "#ffffff",
              borderColor: isDark ? "#1e2939" : "rgba(229,231,235,0.8)",
            },
            grey && styles.grey,
          ]}
        >
          <View onLayout={(e) => setMediaWidth(e.nativeEvent.layout.width)}>
            {previewItems.length > 0 ? (
              <DishSlider
                items={previewItems}
                width={mediaWidth}
                height={mediaHeight}
                autoPlay={!isBanned && availability.isOpen}
                onSelect={openRestaurant}
              />
            ) : (
              <RestaurantImageCarousel
                restaurant={restaurant}
                priority={index < 3}
                autoPlay={!isBanned && availability.isOpen}
                height={mediaHeight}
                onSlideClick={(slide) => {
                  if (slide?.id && slide?.isRecommended) openRestaurant(slide.id);
                  else openRestaurant();
                }}
              />
            )}
            {!isBanned ? (
              <Pressable
                onPress={() => onToggleFavorite?.(restaurant, slug, favorite)}
                accessibilityLabel={favorite ? "Remove from favorites" : "Add to favorites"}
                style={styles.bookmark}
              >
                <Bookmark size={28} color={favorite ? "#fb2c36" : "#ffffff"} fill={favorite ? "#fb2c36" : "none"} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.info}>
            <View style={styles.titleRow}>
              <Text numberOfLines={1} style={[styles.name, { color: isDark ? "#ffffff" : "#030712" }]}>
                {restaurant.name}
              </Text>
              <View style={styles.ratingPill}>
                <Star size={12} color="#ffffff" fill="#ffffff" strokeWidth={0} />
                <Text style={styles.ratingText}>
                  {Number(restaurant.rating) > 0 ? Number(restaurant.rating).toFixed(1) : "New"}
                </Text>
              </View>
            </View>
            {metaParts.length > 0 ? (
              <View style={styles.metaRow}>
                <Zap size={14} color="#008236" fill="#008236" />
                <Text numberOfLines={1} style={styles.meta}>
                  {metaParts.join(" | ")}
                </Text>
              </View>
            ) : null}
            {!availability.isOpen ? (
              <Text style={styles.offline}>Offline</Text>
            ) : availability.closingCountdownLabel && availability.openingTime && availability.closingTime ? (
              <View style={styles.countdown}>
                <Timer size={12} color={colors.primary} strokeWidth={3} />
                <Text style={[styles.countdownText, { color: colors.primary }]}>{availability.closingCountdownLabel}</Text>
              </View>
            ) : null}
            {headlineOffer ? (
              <View style={[styles.offerRow, { borderTopColor: isDark ? "#1e2939" : "#f3f4f6" }]}>
                <BadgePercent size={16} color="#155dfc" />
                <Text numberOfLines={1} style={[styles.offer, { color: isDark ? "#e5e7eb" : "#364153" }]}>
                  {headlineOffer}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>
      </RestaurantCarouselStateProvider>
    </Animated.View>
  );
}

export default memo(HomeRestaurantCard);

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden", boxShadow: "0px 1px 2px rgba(0,0,0,0.05)" },
  grey: { filter: [{ grayscale: 1 }], opacity: 0.75 },
  chipRow: { position: "absolute", top: 12, left: 12, right: 56, flexDirection: "row" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%", borderRadius: 8, backgroundColor: "rgba(0,0,0,0.7)", paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { fontSize: 13, fontWeight: "600", color: "#ffffff" },
  chipName: { flexShrink: 1 },
  vegBox: { width: 14, height: 14, borderRadius: 3, borderWidth: 1, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
  vegDot: { width: 6, height: 6, borderRadius: 3 },
  dots: { position: "absolute", right: 12, bottom: 10, flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.6)" },
  dotActive: { width: 20, backgroundColor: "#ffffff" },
  bookmark: { position: "absolute", right: 8, top: 8, width: 40, height: 40, alignItems: "center", justifyContent: "center", zIndex: 20 },
  info: { paddingHorizontal: 16, paddingVertical: 12 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  name: { flex: 1, fontSize: 20, fontWeight: "700", lineHeight: 25, letterSpacing: -0.5 },
  ratingPill: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 9999, backgroundColor: "#016630", paddingHorizontal: 10, paddingVertical: 4 },
  ratingText: { fontSize: 13, fontWeight: "700", color: "#ffffff" },
  metaRow: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 4 },
  meta: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: "#008236" },
  offline: { marginTop: 4, fontSize: 12, fontWeight: "700", color: "#6a7282" },
  countdown: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 4 },
  countdownText: { fontSize: 12, fontWeight: "700" },
  offerRow: { marginTop: 10, borderTopWidth: 1, paddingTop: 10, flexDirection: "row", alignItems: "center", gap: 6 },
  offer: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
});
