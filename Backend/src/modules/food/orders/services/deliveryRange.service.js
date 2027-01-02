import { FoodDeliveryCommissionRule } from '../../admin/models/deliveryCommissionRule.model.js';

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
