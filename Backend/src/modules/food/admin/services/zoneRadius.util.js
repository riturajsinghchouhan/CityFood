const KM_PER_MILE = 1.60934;
const EARTH_RADIUS_KM = 6371;
// Circles that only touch are allowed; 1 m absorbs coordinate/radius rounding.
const OVERLAP_TOLERANCE_KM = 0.001;

const toFinite = (value) => {
    const n = typeof value === 'number' ? value : parseFloat(String(value));
    return Number.isFinite(n) ? n : null;
};

const toRadians = (value) => (value * Math.PI) / 180;

export const getDistanceKm = (lat1, lng1, lat2, lng2) => {
    const deltaLat = toRadians(lat2 - lat1);
    const deltaLng = toRadians(lng2 - lng1);
    const a =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(deltaLng / 2) ** 2;
    return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const radiusToKm = (radius, unit) => (unit === 'miles' ? radius * KM_PER_MILE : radius);

/** Returns { circles } with rounded values, or { error } if any entry is invalid. */
export const normalizeRadiusZones = (value) => {
    if (!Array.isArray(value)) return { error: 'Radius list must be an array' };
    const circles = [];
    for (const [index, item] of value.entries()) {
        const latitude = toFinite(item?.latitude);
        const longitude = toFinite(item?.longitude);
        const radius = toFinite(item?.radius);
        if (latitude === null || longitude === null || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
            return { error: `Radius ${index + 1} has an invalid center point` };
        }
        const rounded = radius === null ? 0 : Number(radius.toFixed(2));
        if (rounded <= 0) return { error: `Radius ${index + 1} must be greater than 0` };
        circles.push({
            latitude: Number(latitude.toFixed(6)),
            longitude: Number(longitude.toFixed(6)),
            radius: rounded
        });
    }
    return { circles };
};

/** Returns the 0-based index pair of the first two overlapping circles, or null. */
export const findOverlappingRadiusZones = (circles, unit) => {
    for (let i = 0; i < circles.length; i++) {
        for (let j = i + 1; j < circles.length; j++) {
            const a = circles[i];
            const b = circles[j];
            const distance = getDistanceKm(a.latitude, a.longitude, b.latitude, b.longitude);
            if (distance + OVERLAP_TOLERANCE_KM < radiusToKm(a.radius + b.radius, unit)) return [i, j];
        }
    }
    return null;
};

/** Circles of a zone. Zones saved before multi-radius support use centerPoint + serviceRadius. */
export const getZoneCircles = (zone) => {
    if (Array.isArray(zone?.radiusZones) && zone.radiusZones.length > 0) return zone.radiusZones;
    const latitude = toFinite(zone?.centerPoint?.latitude);
    const longitude = toFinite(zone?.centerPoint?.longitude);
    const radius = toFinite(zone?.serviceRadius);
    if (latitude === null || longitude === null || radius === null || radius < 0) return [];
    return [{ latitude, longitude, radius }];
};

export const isPointWithinZoneRadius = (lat, lng, zone) => {
    if (!zone?.isRadiusEnabled) return false;
    return getZoneCircles(zone).some(
        (circle) =>
            getDistanceKm(lat, lng, circle.latitude, circle.longitude) <= radiusToKm(circle.radius, zone.unit)
    );
};

// Ray-casting point-in-polygon for lat/lng polygons.
export const isPointInPolygon = (lat, lng, polygon) => {
    if (!Array.isArray(polygon) || polygon.length < 3) return false;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].longitude;
        const yi = polygon[i].latitude;
        const xj = polygon[j].longitude;
        const yj = polygon[j].latitude;
        const intersect =
            yi > lat !== yj > lat &&
            lng < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
        if (intersect) inside = !inside;
    }
    return inside;
};

/** True when the zone delivers to the point: inside a radius circle if radius is on, else inside the polygon. */
export const doesZoneServePoint = (lat, lng, zone) => {
    if (zone?.isRadiusEnabled) {
        return isPointWithinZoneRadius(lat, lng, zone);
    }

    const coords = Array.isArray(zone?.coordinates) ? zone.coordinates : [];
    if (coords.length >= 3) {
        return isPointInPolygon(lat, lng, coords);
    }

    return false;
};
