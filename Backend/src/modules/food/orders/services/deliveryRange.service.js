import { FoodDeliveryCommissionRule } from '../../admin/models/deliveryCommissionRule.model.js';
import { FoodZone } from '../../admin/models/zone.model.js';
import { doesZoneServePoint, isPointWithinZoneRadius } from '../../admin/services/zoneRadius.util.js';

const COMMISSION_CACHE_MS = 10 * 1000;
let commissionRulesCache = null;
let commissionRulesLoadedAt = 0;

/** Active delivery boy commission rules (distance slabs set by admin), cached for 10 s. */
export async function getActiveCommissionRules() {
  const now = Date.now();
  if (commissionRulesCache && now - commissionRulesLoadedAt < COMMISSION_CACHE_MS) {
    return commissionRulesCache;
  }
  const list = await FoodDeliveryCommissionRule.find({ status: { $ne: false } }).lean();
  commissionRulesCache = list || [];
  commissionRulesLoadedAt = now;
  return commissionRulesCache;
}

/** True when a slab covers the distance. A slab without maxDistance has no upper limit. */
export function isDistanceCovered(distanceKm, rules = []) {
  if (distanceKm == null) return false;
  const d = Number(distanceKm);
  if (!Number.isFinite(d) || d < 0) return false;
  return rules.some((r) => {
    const min = Number(r.minDistance || 0);
    const max = r.maxDistance == null ? Infinity : Number(r.maxDistance);
    return d >= min && d <= max;
  });
}

/**
 * Customer-facing reason when no active zone serves the delivery point ([lng, lat]), or null.
 * Same rule as GET /zones/detect, so a customer the app shows as out of service cannot order.
 */
export async function getServiceAreaError(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const [lng, lat] = coordinates.map(Number);
  const zones = await FoodZone.find({ isActive: true })
    .select('coordinates isRadiusEnabled radiusZones centerPoint serviceRadius unit')
    .lean();
  if (zones.some((zone) => doesZoneServePoint(lat, lng, zone))) return null;
  return 'Delivery is not available at this address. It is outside our service area.';
}

/**
 * Ids (strings) of the given restaurants that sit outside the radius of their own zone.
 * Zones without a radius never exclude a restaurant. Needs zoneId and location on each restaurant.
 */
export async function findRestaurantsOutsideRadius(restaurants = []) {
  const zoneIds = [...new Set(restaurants.map((r) => r?.zoneId && String(r.zoneId)).filter(Boolean))];
  if (!zoneIds.length) return new Set();
  const zones = await FoodZone.find({ _id: { $in: zoneIds }, isRadiusEnabled: true })
    .select('isRadiusEnabled radiusZones centerPoint serviceRadius unit')
    .lean();
  const zoneById = new Map(zones.map((zone) => [String(zone._id), zone]));
  return new Set(
    restaurants
      .filter((r) => {
        const zone = zoneById.get(String(r?.zoneId));
        const coordinates = r?.location?.coordinates;
        if (!zone || !Array.isArray(coordinates) || coordinates.length !== 2) return false;
        return !isPointWithinZoneRadius(Number(coordinates[1]), Number(coordinates[0]), zone);
      })
      .map((r) => String(r._id))
  );
}

/** Customer-facing reason when the restaurant is outside its zone's radius, or null. */
export async function getRestaurantRadiusError(restaurant) {
  if (!(await findRestaurantsOutsideRadius([restaurant])).size) return null;
  return 'This restaurant is outside our service area and cannot take orders right now.';
}

/**
 * Customer-facing reason why an order cannot be delivered, or null when it can.
 * Without a slab for the distance there is no payout for the delivery boy, so no order.
 */
export async function getDeliveryRangeError(distanceKm) {
  if (distanceKm == null || !Number.isFinite(Number(distanceKm))) {
    return 'We could not calculate the delivery distance. Please select your delivery location on the map again.';
  }
  if (isDistanceCovered(distanceKm, await getActiveCommissionRules())) return null;
  return `Delivery is not available for this address (${Number(distanceKm).toFixed(2)} km away). Please choose a nearer address or restaurant.`;
}
