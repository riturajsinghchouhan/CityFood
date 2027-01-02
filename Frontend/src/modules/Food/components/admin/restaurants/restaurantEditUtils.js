export const NO_ZONE_LABEL = "Not assigned"

/** Zone name of a restaurant whose zoneId is populated. Empty when it has no zone or the zone was deleted. */
export const getRestaurantZoneName = (restaurant) =>
  restaurant?.zoneId?.name || restaurant?.zoneId?.zoneName || ""

const text = (value) => (value === null || value === undefined ? "" : String(value))
const list = (value) => (Array.isArray(value) ? value.filter(Boolean) : [])

/** Keys match the body of PATCH /food/admin/restaurants/:id. */
export const buildDetailsForm = (restaurant) => ({
  name: text(restaurant?.restaurantName || restaurant?.name),
  pureVegRestaurant: restaurant?.pureVegRestaurant === true,
  ownerName: text(restaurant?.ownerName),
  ownerEmail: text(restaurant?.ownerEmail),
  ownerPhone: text(restaurant?.ownerPhone),
  primaryContactNumber: text(restaurant?.primaryContactNumber),
  secondaryContactNumber: text(restaurant?.secondaryContactNumber),
  estimatedDeliveryTime: text(restaurant?.estimatedDeliveryTime),
  isAcceptingOrders: restaurant?.isAcceptingOrders !== false,
  cuisines: list(restaurant?.cuisines).join(", "),
  offer: text(restaurant?.offer),
  featuredDish: text(restaurant?.featuredDish),
  featuredPrice: text(restaurant?.featuredPrice),
  panNumber: text(restaurant?.panNumber),
  nameOnPan: text(restaurant?.nameOnPan),
  gstRegistered: restaurant?.gstRegistered === true,
  gstNumber: text(restaurant?.gstNumber),
  gstLegalName: text(restaurant?.gstLegalName),
  gstAddress: text(restaurant?.gstAddress),
  fssaiNumber: text(restaurant?.fssaiNumber),
  fssaiExpiry: text(restaurant?.fssaiExpiry).slice(0, 10),
  accountHolderName: text(restaurant?.accountHolderName),
  accountNumber: text(restaurant?.accountNumber),
  ifscCode: text(restaurant?.ifscCode),
  accountType: text(restaurant?.accountType),
  upiId: text(restaurant?.upiId),
  coverImages: list(restaurant?.coverImages),
  menuImages: list(restaurant?.menuImages),
})

export const buildLocationForm = (restaurant) => {
  const loc = restaurant?.location || {}
  const pick = (key) => text(loc[key] || restaurant?.[key])
  const latitude = Number(loc.latitude ?? loc.coordinates?.[1])
  const longitude = Number(loc.longitude ?? loc.coordinates?.[0])
  // (0, 0) is how unset coordinates were saved.
  const hasPoint =
    Number.isFinite(latitude) && Number.isFinite(longitude) && !(Math.abs(latitude) < 1 && Math.abs(longitude) < 1)

  const parts = ["addressLine1", "addressLine2", "area", "city", "state", "pincode"].map(pick).filter(Boolean)
  return {
    formattedAddress: text(loc.formattedAddress || loc.address) || parts.join(", "),
    addressLine1: pick("addressLine1"),
    addressLine2: pick("addressLine2"),
    area: pick("area"),
    city: pick("city"),
    state: pick("state"),
    pincode: pick("pincode"),
    landmark: pick("landmark"),
    latitude: hasPoint ? String(latitude) : "",
    longitude: hasPoint ? String(longitude) : "",
  }
}

/** Only the fields that differ, so untouched data is never overwritten. */
export const getChangedFields = (initial, current) =>
  Object.fromEntries(
    Object.entries(current)
      .map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])
      .filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(initial?.[key])),
  )

/** Returns an error message, or "" when the address can be saved. */
export const getLocationError = (location) => {
  if (!location.formattedAddress.trim()) return "Address is required"
  const hasLatitude = location.latitude.trim() !== ""
  const hasLongitude = location.longitude.trim() !== ""
  if (!hasLatitude && !hasLongitude) return ""
  const latitude = Number(location.latitude)
  const longitude = Number(location.longitude)
  if (
    !hasLatitude || !hasLongitude ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 || Math.abs(longitude) > 180
  ) {
    return "Enter a valid latitude and longitude"
  }
  return ""
}
