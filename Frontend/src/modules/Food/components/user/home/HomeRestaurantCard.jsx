import { Link, useNavigate } from "react-router-dom";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgePercent,
  Bookmark,
  Star,
  Timer,
  Zap,
} from "lucide-react";
import { Card } from "@food/components/ui/card";
import { Button } from "@food/components/ui/button";
import RestaurantImageCarousel, {
  RestaurantCarouselStateProvider,
  resolveItemOffer,
} from "@food/components/user/home/RestaurantImageCarousel";
import { foodImages } from "@food/constants/images";
import { useDeferredOutletTimings } from "@food/hooks/user/useDeferredOutletTimings";
import { getRestaurantAvailabilityStatus } from "@food/utils/restaurantAvailability";

function resolveRestaurantSlug(restaurant, index) {
  const nameStr = typeof restaurant?.name === "string" ? restaurant.name.trim() : "";
  const fallbackSlugSource =
    nameStr ||
    (typeof restaurant?.restaurantName === "string"
      ? restaurant.restaurantName.trim()
      : "") ||
    String(
      restaurant?.slug ||
        restaurant?.id ||
        restaurant?._id ||
        `restaurant-${index}`,
    );

  return typeof restaurant?.slug === "string" && restaurant.slug.trim()
    ? restaurant.slug.trim()
    : fallbackSlugSource.toLowerCase().replace(/\s+/g, "-");
}

function resolveImageUrl(url, backendOrigin) {
  if (typeof url !== "string" || !url.trim()) return "";
  const trimmed = url.trim();
  if (/^(https?:|\/\/|data:|blob:)/i.test(trimmed) || !backendOrigin) return trimmed;
  return `${backendOrigin.replace(/\/$/, "")}${trimmed.startsWith("/") ? trimmed : `/${trimmed}`}`;
}

// Restaurant-level headline shown above the name, e.g. "20% OFF" or an offer title.
function resolveHeadlineOffer(restaurant) {
  if (typeof restaurant?.offer === "string" && restaurant.offer.trim()) {
    return restaurant.offer.trim();
  }
  const offers = Array.isArray(restaurant?.offers) ? restaurant.offers : [];
  const best = offers.reduce(
    (acc, offer) =>
      !acc || Number(offer.discountValue) > Number(acc.discountValue) ? offer : acc,
    null,
  );
  if (best) {
    const value = Number(best.discountValue) || 0;
    const isFlat = String(best.discountType || "").toUpperCase() === "FLAT";
    if (best.title) return best.title;
    if (value > 0) return isFlat ? `Flat ₹${value} off` : `${value}% off`;
  }
  if (Number(restaurant?.discount) > 0) return `${restaurant.discount}% off`;
  return null;
}

function buildPreviewItems(restaurant, backendOrigin) {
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

      return {
        id: item.id || item._id,
        name: item.name,
        image:
          resolveImageUrl(item.image || item.imageUrl, backendOrigin) ||
          foodImages[idx % foodImages.length],
        foodType: item.foodType,
        finalPrice,
      };
    });
}

function DishSlide({ item, onSelect }) {
  const isVeg = item.foodType === "Veg";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(event) => onSelect(item.id, event)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onSelect(item.id, event);
      }}
      className="relative h-full w-full flex-shrink-0 snap-center text-left focus:outline-none"
    >
      <img
        src={item.image}
        alt={item.name}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
        onError={(event) => {
          event.currentTarget.src = foodImages[0];
        }}
      />

      {/* Dish name and price */}
      <div className="absolute left-3 right-14 top-3 flex">
        <div className="flex max-w-full items-center gap-1.5 rounded-lg bg-black/70 px-2 py-1 text-[13px] text-white backdrop-blur-sm">
          {item.foodType && (
            <span
              className={`flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded-[3px] border bg-white ${
                isVeg ? "border-green-600" : "border-red-600"
              }`}
              title={isVeg ? "Vegetarian" : "Non-vegetarian"}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${isVeg ? "bg-green-600" : "bg-red-600"}`} />
            </span>
          )}
          <span className="min-w-0 truncate font-medium">{item.name}</span>
          <span className="flex-shrink-0">·</span>
          <span className="flex-shrink-0 font-semibold">₹{Math.round(item.finalPrice)}</span>
        </div>
      </div>
    </div>
  );
}

function DishSlider({ items, autoPlay, onSelect }) {
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);

  const handleScroll = () => {
    const track = trackRef.current;
    if (track?.clientWidth) setActive(Math.round(track.scrollLeft / track.clientWidth));
  };

  const scrollToSlide = (index) => {
    const track = trackRef.current;
    track?.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (!autoPlay || items.length <= 1) return undefined;
    const timer = setTimeout(() => scrollToSlide((active + 1) % items.length), 4000);
    return () => clearTimeout(timer);
  }, [autoPlay, active, items.length]);

  return (
    <div className="relative aspect-[16/10] w-full bg-gray-100 dark:bg-zinc-800">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scrollbar-hide"
      >
        {items.map((item) => (
          <DishSlide key={item.id || item.name} item={item} onSelect={onSelect} />
        ))}
      </div>

      {items.length > 1 && (
        <div className="absolute bottom-2 right-3 flex items-center">
          {items.map((item, index) => (
            <button
              key={item.id || item.name}
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                scrollToSlide(index);
              }}
              aria-label={`Show ${item.name}`}
              className="flex h-5 items-center px-0.5"
            >
              <span
                className={`block h-1.5 rounded-full shadow transition-all ${
                  index === active ? "w-5 bg-white" : "w-1.5 bg-white/60"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function HomeRestaurantCard({
  restaurant,
  index = 0,
  backendOrigin = "",
  isOutOfService = false,
  isFavorite,
  onToggleFavorite,
  animateEntrance = false,
}) {
  const navigate = useNavigate();
  const isBanned = Boolean(
    restaurant?.isBanned === true ||
    restaurant?.status === 'banned' ||
    (restaurant?.status === 'rejected' && /disabled by admin|banned/i.test(restaurant?.rejectionReason || ''))
  );

  const { ref, outletTimings } = useDeferredOutletTimings(
    restaurant?.mongoId,
    restaurant?.outletTimings ?? null,
  );

  const restaurantForAvailability = useMemo(
    () => ({ ...restaurant, outletTimings: outletTimings ?? restaurant?.outletTimings }),
    [restaurant, outletTimings],
  );

  const rawAvailability = getRestaurantAvailabilityStatus(
    restaurantForAvailability,
    new Date()
  );

  // If banned, it visually presents exactly like an approved restaurant when offline
  const availability = isBanned
    ? { ...rawAvailability, isOpen: false, closingCountdownLabel: null }
    : rawAvailability;

  const restaurantSlug = resolveRestaurantSlug(restaurant, index);
  const favorite = !isBanned && typeof isFavorite === 'function' ? isFavorite(restaurantSlug) : false;
  const priority = index < 3;

  const previewItems = useMemo(
    () => buildPreviewItems(restaurant, backendOrigin),
    [restaurant, backendOrigin],
  );
  const headlineOffer = useMemo(() => resolveHeadlineOffer(restaurant), [restaurant]);
  const cuisineText = (Array.isArray(restaurant?.cuisines) && restaurant.cuisines.length > 0
    ? restaurant.cuisines.slice(0, 2).join(", ")
    : restaurant?.cuisine) || "";
  const metaParts = [restaurant?.deliveryTime, restaurant?.distance, cuisineText].filter(Boolean);

  const openItem = (itemId, event) => {
    if (isBanned) return;
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    navigate(`/user/restaurants/${restaurantSlug}${itemId ? `?highlightItemId=${itemId}` : ""}`);
  };

  const handleSlideClick = (slide, event) => {
    if (slide?.id && slide?.isRecommended) openItem(slide.id, event);
  };

  const CardWrapper = isBanned ? "div" : Link;
  const cardWrapperProps = isBanned
    ? { className: "h-full flex cursor-not-allowed select-none" }
    : { to: `/user/restaurants/${restaurantSlug}`, className: "h-full flex" };

  return (
    <div
      ref={ref}
      className={`h-full ${isBanned ? "cursor-not-allowed select-none" : ""}`}
      style={{
        animation: animateEntrance
          ? `fade-in-up 0.5s ease-out ${Math.min(index, 9) * 0.05}s backwards`
          : "none",
      }}
    >
      <CardWrapper {...cardWrapperProps}>
        <RestaurantCarouselStateProvider>
          <Card
            className={`overflow-hidden gap-0 border border-gray-200/80 dark:border-gray-800 bg-white dark:bg-[#1a1a1a] py-0 rounded-2xl flex flex-col h-full w-full relative shadow-sm transition-shadow duration-300 ${
              isBanned || isOutOfService || !availability.isOpen
                ? "grayscale opacity-75"
                : ""
            } ${isBanned ? "cursor-not-allowed" : "cursor-pointer hover:shadow-lg"}`}
          >
            <div className="relative">
              {previewItems.length > 0 ? (
                <DishSlider
                  items={previewItems}
                  autoPlay={!isBanned && availability.isOpen}
                  onSelect={openItem}
                />
              ) : (
                <RestaurantImageCarousel
                  restaurant={restaurant}
                  priority={priority}
                  autoPlay={!isBanned && availability.isOpen}
                  backendOrigin={backendOrigin}
                  onSlideClick={handleSlideClick}
                  className="aspect-[16/10]"
                  roundedClass="rounded-none"
                />
              )}

              {!isBanned && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(event) => onToggleFavorite(event, restaurant, restaurantSlug, favorite)}
                  aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
                  className="absolute right-2 top-2 z-20 h-10 w-10 rounded-full text-white hover:bg-black/30 hover:text-white"
                >
                  <Bookmark className={`!h-7 !w-7 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] ${favorite ? "fill-red-500 text-red-500" : ""}`} />
                </Button>
              )}
            </div>

            {/* Restaurant info */}
            <div className="px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="min-w-0 text-[20px] font-bold leading-tight tracking-tight text-gray-950 dark:text-white line-clamp-1">
                  {restaurant.name}
                </h3>
                <span className="flex flex-shrink-0 items-center gap-1 rounded-full bg-green-800 px-2.5 py-1 text-[13px] font-bold text-white">
                  <Star className="h-3 w-3 fill-white text-white" strokeWidth={0} />
                  {Number(restaurant.rating) > 0 ? Number(restaurant.rating).toFixed(1) : "New"}
                </span>
              </div>

              {metaParts.length > 0 && (
                <p className="mt-1 flex items-center gap-1 text-[14px] font-semibold text-green-700 dark:text-green-500">
                  <Zap className="h-3.5 w-3.5 flex-shrink-0 fill-current" />
                  <span className="truncate">{metaParts.join(" | ")}</span>
                </p>
              )}

              {!availability.isOpen ? (
                <p className="mt-1 text-[12px] font-bold text-gray-500">Offline</p>
              ) : (
                availability.closingCountdownLabel &&
                availability.openingTime &&
                availability.closingTime && (
                  <p className="mt-1 flex items-center gap-1 text-[12px] font-bold text-primary">
                    <Timer className="h-3 w-3 flex-shrink-0" strokeWidth={3} />
                    {availability.closingCountdownLabel}
                  </p>
                )
              )}

              {headlineOffer && (
                <p className="mt-2.5 flex items-center gap-1.5 border-t border-gray-100 dark:border-gray-800 pt-2.5 text-[14px] font-semibold text-gray-700 dark:text-gray-200">
                  <BadgePercent className="h-4 w-4 flex-shrink-0 text-blue-600" />
                  <span className="truncate">{headlineOffer}</span>
                </p>
              )}
            </div>
          </Card>
        </RestaurantCarouselStateProvider>
      </CardWrapper>
    </div>
  );
}

export default memo(HomeRestaurantCard);
