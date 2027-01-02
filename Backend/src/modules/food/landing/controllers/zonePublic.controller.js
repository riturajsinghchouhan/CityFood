import { FoodZone } from '../../admin/models/zone.model.js';
import { doesZoneServePoint, isPointInPolygon, isPointWithinZoneRadius } from '../../admin/services/zoneRadius.util.js';

const toFinite = (v) => {
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
};

/** GET /zones/detect?lat=..&lng=.. */
export const detectZonePublicController = async (req, res, next) => {
    try {
        const lat = toFinite(req.query.lat);
        const lng = toFinite(req.query.lng);
        if (lat === null || lng === null) {
            return res.status(400).json({ success: false, message: 'lat and lng are required' });
        }

        const zones = await FoodZone.find({ isActive: true }).lean();
        let radiusBlockedZone = null;

        for (const zone of zones) {
            if (doesZoneServePoint(lat, lng, zone)) {
                return res.status(200).json({
                    success: true,
                    message: 'Zone detected',
                    data: { status: 'IN_SERVICE', zoneId: zone._id, zone }
                });
            }

            if (!radiusBlockedZone && zone?.isRadiusEnabled) {
                const coords = Array.isArray(zone?.coordinates) ? zone.coordinates : [];
                if (coords.length >= 3 && isPointInPolygon(lat, lng, coords) && !isPointWithinZoneRadius(lat, lng, zone)) {
                    radiusBlockedZone = zone;
                }
            }
        }

        if (radiusBlockedZone) {
            return res.status(200).json({
                success: true,
                message: 'Outside service radius',
                data: { status: 'OUT_OF_RADIUS', zoneId: null, zone: radiusBlockedZone }
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Out of service zone',
            data: { status: 'OUT_OF_ZONE', zoneId: null, zone: null }
        });
    } catch (error) {
        next(error);
    }
};

/** GET /zones/public - list active zones for onboarding/selects */
export const listZonesPublicController = async (_req, res, next) => {
    try {
        const zones = await FoodZone.find({ isActive: true })
            .select('name zoneName serviceLocation country unit isActive coordinates centerPoint radiusZones serviceRadius isRadiusEnabled createdAt')
            .sort({ createdAt: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Zones fetched successfully',
            data: { zones }
        });
    } catch (error) {
        next(error);
    }
};

/** GET /zones/nearby - list zones for hotspot/nearby visualization */
export const listZonesNearbyPublicController = async (req, res, next) => {
    try {
        const zones = await FoodZone.find({ isActive: true })
            .select('name zoneName serviceLocation country unit isActive coordinates centerPoint radiusZones serviceRadius isRadiusEnabled createdAt')
            .sort({ createdAt: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Nearby zones fetched',
            data: { zones }
        });
    } catch (error) {
        next(error);
    }
};
