import mongoose from 'mongoose';
import { FoodGourmetRestaurant } from '../models/gourmetRestaurant.model.js';
import { FoodRestaurant } from '../../restaurant/models/restaurant.model.js';
import { getPublicGourmetRestaurants } from '../services/gourmet.service.js';

const isFranchiseRole = (req) => String(req.user?.role || '').toUpperCase() === 'FRANCHISE_OWNER' || Boolean(req.franchise);

const getFranchiseZoneId = (req) => {
    const raw = req.franchise?.zoneId || req.zoneId;
    if (!raw) return null;
    return typeof raw === 'object' && raw._id ? String(raw._id) : String(raw);
};

const verifyGourmetOwnership = async (id, req) => {
    if (!isFranchiseRole(req)) return { allowed: true };
    const fZoneId = getFranchiseZoneId(req);
    const doc = await FoodGourmetRestaurant.findById(id).select('zoneId').lean();
    if (!doc) return { allowed: true, notFound: true };
    const docZone = doc.zoneId ? String(doc.zoneId) : null;
    if (docZone !== String(fZoneId)) {
        return { allowed: false };
    }
    return { allowed: true };
};

/** GET /hero-banners/gourmet - list Gourmet (admin). Returns { success, data: { restaurants } } */
export const listGourmetAdmin = async (req, res, next) => {
    try {
        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        const filter = {};
        if (isFranchise && fZoneId && mongoose.Types.ObjectId.isValid(fZoneId)) {
            filter.zoneId = new mongoose.Types.ObjectId(fZoneId);
        } else {
            const zoneId = req.zoneId || req.query.zoneId;
            if (zoneId && zoneId !== 'all') {
                if (zoneId === 'global') {
                    filter.$or = [{ zoneId: null }, { zoneId: { $exists: false } }];
                } else if (mongoose.Types.ObjectId.isValid(zoneId)) {
                    filter.zoneId = new mongoose.Types.ObjectId(zoneId);
                }
            }
        }

        const docs = await FoodGourmetRestaurant.find(filter).sort({ priority: 1, createdAt: -1 }).lean();
        const restaurantIds = [...new Set(docs.map((d) => d.restaurantId))];
        const restaurants = await FoodRestaurant.find({ _id: { $in: restaurantIds } })
            .select('restaurantName area city profileImage rating')
            .lean();
        const restaurantMap = new Map(restaurants.map((r) => [r._id.toString(), r]));
        const list = docs.map((d) => {
            const r = restaurantMap.get(d.restaurantId?.toString());
            return {
                _id: d._id,
                restaurantId: d.restaurantId,
                zoneId: d.zoneId,
                priority: d.priority,
                order: d.priority,
                isActive: d.isActive,
                restaurant: r ? {
                    _id: r._id,
                    name: r.restaurantName,
                    rating: r.rating || 0,
                    profileImage: r.profileImage ? { url: r.profileImage } : null,
                    area: r.area,
                    city: r.city
                } : null
            };
        });
        res.status(200).json({
            success: true,
            message: 'Gourmet restaurants fetched',
            data: { restaurants: list }
        });
    } catch (error) {
        next(error);
    }
};

/** POST /hero-banners/gourmet - add restaurant. Body: { restaurantId } */
export const createGourmetAdmin = async (req, res, next) => {
    try {
        const { restaurantId } = req.body || {};
        if (!restaurantId) {
            return res.status(400).json({ success: false, message: 'restaurantId is required' });
        }

        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        let resolvedZoneId = null;
        if (isFranchise) {
            if (!fZoneId || !mongoose.Types.ObjectId.isValid(fZoneId)) {
                return res.status(403).json({ success: false, message: 'Franchise does not have a valid assigned zone' });
            }
            const restaurant = await FoodRestaurant.findById(restaurantId).select('zoneId').lean();
            if (!restaurant || String(restaurant.zoneId) !== String(fZoneId)) {
                return res.status(403).json({ success: false, message: 'You can only add restaurants belonging to your assigned zone' });
            }
            resolvedZoneId = fZoneId;
        } else {
            const rawZoneId = (req.body.zoneId && req.body.zoneId !== "null" && req.body.zoneId !== "undefined" && req.body.zoneId !== "global")
                ? req.body.zoneId
                : null;
            resolvedZoneId = (rawZoneId && mongoose.Types.ObjectId.isValid(rawZoneId)) ? rawZoneId : null;
        }

        const existing = await FoodGourmetRestaurant.findOne({ restaurantId });
        if (existing) {
            return res.status(400).json({ success: false, message: 'Restaurant already in Gourmet' });
        }
        const count = await FoodGourmetRestaurant.countDocuments();
        const doc = await FoodGourmetRestaurant.create({ restaurantId, zoneId: resolvedZoneId, priority: count });
        const list = await getPublicGourmetRestaurants();
        const restaurants = (list || []).map((d) => ({
            _id: d._id,
            restaurantId: d.restaurantId,
            zoneId: d.zoneId,
            priority: d.priority,
            order: d.priority,
            isActive: d.isActive,
            restaurant: d.restaurant ? {
                _id: d.restaurant._id,
                name: d.restaurant.name,
                rating: d.restaurant.rating || 0,
                profileImage: d.restaurant.profileImage,
                area: d.restaurant.area,
                city: d.restaurant.city
            } : null
        })).filter((r) => r && r._id);
        res.status(201).json({
            success: true,
            message: 'Restaurant added to Gourmet',
            data: { restaurants, item: doc.toObject() }
        });
    } catch (error) {
        next(error);
    }
};

/** DELETE /hero-banners/gourmet/:id */
export const deleteGourmetAdmin = async (req, res, next) => {
    try {
        const { id } = req.params;

        const check = await verifyGourmetOwnership(id, req);
        if (!check.allowed) {
            return res.status(403).json({ success: false, message: 'You can only remove restaurants belonging to your assigned zone' });
        }

        const doc = await FoodGourmetRestaurant.findByIdAndDelete(id);
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Gourmet entry not found' });
        }
        res.status(200).json({ success: true, message: 'Restaurant removed from Gourmet', data: { id } });
    } catch (error) {
        next(error);
    }
};

/** PATCH /hero-banners/gourmet/:id/order - body: { order } */
export const updateGourmetOrderAdmin = async (req, res, next) => {
    try {
        const { id } = req.params;
        const order = parseInt(req.body?.order, 10);
        if (Number.isNaN(order)) {
            return res.status(400).json({ success: false, message: 'order must be a number' });
        }

        const check = await verifyGourmetOwnership(id, req);
        if (!check.allowed) {
            return res.status(403).json({ success: false, message: 'You can only modify restaurants belonging to your assigned zone' });
        }

        const doc = await FoodGourmetRestaurant.findByIdAndUpdate(id, { priority: order }, { new: true });
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Gourmet entry not found' });
        }
        res.status(200).json({ success: true, message: 'Order updated', data: doc.toObject() });
    } catch (error) {
        next(error);
    }
};

/** PATCH /hero-banners/gourmet/:id/status - toggle isActive */
export const toggleGourmetStatusAdmin = async (req, res, next) => {
    try {
        const { id } = req.params;

        const check = await verifyGourmetOwnership(id, req);
        if (!check.allowed) {
            return res.status(403).json({ success: false, message: 'You can only modify restaurants belonging to your assigned zone' });
        }

        const doc = await FoodGourmetRestaurant.findById(id);
        if (!doc) {
            return res.status(404).json({ success: false, message: 'Gourmet entry not found' });
        }
        doc.isActive = !doc.isActive;
        await doc.save();
        res.status(200).json({ success: true, message: doc.isActive ? 'Activated' : 'Deactivated', data: doc.toObject() });
    } catch (error) {
        next(error);
    }
};
