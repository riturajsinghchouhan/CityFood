const METERS_PER_MILE = 1609.34
const EARTH_RADIUS_METERS = 6371000
// Circles that only touch are allowed; 1 m absorbs coordinate/radius rounding.
const OVERLAP_TOLERANCE_METERS = 1

const toRadians = (value) => (value * Math.PI) / 180

export const toRadiusMeters = (radius, unit) => {
  const numeric = Number(radius)
  if (!Number.isFinite(numeric) || numeric <= 0) return 0
  return unit === "miles" ? numeric * METERS_PER_MILE : numeric * 1000
}

export const metersToUnit = (meters, unit) =>
  Number((meters / (unit === "miles" ? METERS_PER_MILE : 1000)).toFixed(2))

export const unitLabel = (unit) => (unit === "miles" ? "mi" : "km")

export const getDistanceMeters = (a, b) => {
  const deltaLat = toRadians(b.latitude - a.latitude)
  const deltaLng = toRadians(b.longitude - a.longitude)
  const h =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(deltaLng / 2) ** 2
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export const circlesOverlap = (a, b, unit) => {
  const radiusA = toRadiusMeters(a.radius, unit)
  const radiusB = toRadiusMeters(b.radius, unit)
  if (!radiusA || !radiusB) return false
  return getDistanceMeters(a, b) + OVERLAP_TOLERANCE_METERS < radiusA + radiusB
}

/**
 * Circles saved on a zone, whether or not radius control is on. Zones saved
 * before multi-radius support use centerPoint + serviceRadius.
 */
export const getStoredZoneCircles = (zone) => {
  if (Array.isArray(zone?.radiusZones) && zone.radiusZones.length > 0) {
    return zone.radiusZones.map(({ latitude, longitude, radius }) => ({ latitude, longitude, radius }))
  }

  const radius = Number(zone?.serviceRadius)
  if (!Number.isFinite(radius) || radius <= 0) return []

  const center = zone?.centerPoint
  if (Number.isFinite(center?.latitude) && Number.isFinite(center?.longitude)) {
    return [{ latitude: center.latitude, longitude: center.longitude, radius }]
  }

  const points = (Array.isArray(zone?.coordinates) ? zone.coordinates : [])
    .map((coord) => ({
      latitude: Number(coord?.latitude ?? coord?.lat),
      longitude: Number(coord?.longitude ?? coord?.lng),
    }))
    .filter((point) => Number.isFinite(point.latitude) && Number.isFinite(point.longitude))
  if (!points.length) return []

  return [
    {
      latitude: points.reduce((sum, point) => sum + point.latitude, 0) / points.length,
      longitude: points.reduce((sum, point) => sum + point.longitude, 0) / points.length,
      radius,
    },
  ]
}

export const getActiveZoneCircles = (zone) =>
  zone?.isRadiusEnabled ? getStoredZoneCircles(zone) : []

export const formatZoneRadius = (zone) => {
  const circles = getActiveZoneCircles(zone)
  if (!circles.length) return "Disabled"
  return circles.map((circle) => `${circle.radius} ${unitLabel(zone.unit)}`).join(", ")
}
