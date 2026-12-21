import { getPublicGourmetRestaurants } from '../services/gourmet.service.js';
import { getLandingSettings } from '../services/landingSettings.service.js';
import { FoodHeroBanner } from '../models/heroBanner.model.js';
import { FoodUnder250Banner } from '../models/under250Banner.model.js';
import { FoodDiningBanner } from '../models/diningBanner.model.js';
import { FoodExploreIcon } from '../models/exploreIcon.model.js';
import { FoodRestaurant } from '../../restaurant/models/restaurant.model.js';
import { sendResponse } from '../../../../utils/response.js';
import mongoose from 'mongoose';

/** Public hero banners for user home: active only, sorted, with linkedRestaurants populated for click-through */
export const getPublicHeroBannersController = async (req, res, next) => {
    try {
        const zoneId = req.zoneId || req.query.zoneId || req.headers['x-zone-id'];
        let docs = [];

        if (zoneId && zoneId !== 'null' && zoneId !== 'undefined' && mongoose.Types.ObjectId.isValid(zoneId)) {
            const targetZone = String(zoneId);
            const zoneObjId = new mongoose.Types.ObjectId(zoneId);

            // 1. Try to find zone-specific banners first
            const zoneDocs = await FoodHeroBanner.find({ isActive: true, zoneId: zoneObjId })
                .sort({ sortOrder: 1, createdAt: -1 })
                .populate({
                    path: 'linkedRestaurantIds',
                    select: '_id restaurantName slug area city rating cuisines profileImage pureVegRestaurant zoneId',
                    model: 'FoodRestaurant'
                })
                .lean();

            if (zoneDocs && zoneDocs.length > 0) {
                docs = zoneDocs;
            } else {
                // 2. Fallback to global banners
                docs = await FoodHeroBanner.find({
                    isActive: true,
                    $or: [{ zoneId: null }, { zoneId: { $exists: false } }]
                })
                    .sort({ sortOrder: 1, createdAt: -1 })
                    .populate({
                        path: 'linkedRestaurantIds',
                        select: '_id restaurantName slug area city rating cuisines profileImage pureVegRestaurant zoneId',
                        model: 'FoodRestaurant'
                    })
                    .lean();
            }

            // Also ensure linked restaurants match user zone if linked
            docs = (docs || []).filter(banner => {
                const linked = banner.linkedRestaurantIds || [];
                if (linked.length === 0) return true;
                return linked.some(r => String(r.zoneId || '') === targetZone);
            });
        } else {
            docs = await FoodHeroBanner.find({
                isActive: true,
                $or: [{ zoneId: null }, { zoneId: { $exists: false } }]
            })
                .sort({ sortOrder: 1, createdAt: -1 })
                .populate({
                    path: 'linkedRestaurantIds',
                    select: '_id restaurantName slug area city rating cuisines profileImage pureVegRestaurant zoneId',
                    model: 'FoodRestaurant'
                })
                .lean();
        }

        const banners = (docs || []).map((b) => {
            const { linkedRestaurantIds, ...rest } = b;
            return {
                ...rest,
                linkedRestaurants: Array.isArray(linkedRestaurantIds) ? linkedRestaurantIds : [],
                imageUrl: b.imageUrl
            };
        });
        return sendResponse(res, 200, 'Hero banners fetched', { banners });
    } catch (error) {
        next(error);
    }
};

export const getPublicUnder250BannersController = async (req, res, next) => {
    try {
        const zoneId = req.zoneId || req.query.zoneId || req.headers['x-zone-id'];
        const query = { isActive: true };
        if (zoneId && zoneId !== 'null' && zoneId !== 'undefined' && mongoose.Types.ObjectId.isValid(zoneId)) {
            query.$or = [
                { zoneId: new mongoose.Types.ObjectId(zoneId) },
                { zoneId: null },
                { zoneId: { $exists: false } }
            ];
        } else {
            query.$or = [{ zoneId: null }, { zoneId: { $exists: false } }];
        }
        const docs = await FoodUnder250Banner.find(query).sort({ sortOrder: 1, createdAt: -1 }).lean();
        return sendResponse(res, 200, 'Under 250 banners fetched', { banners: docs });
    } catch (error) {
        next(error);
    }
};

export const getPublicDiningBannersController = async (req, res, next) => {
    try {
        const zoneId = req.zoneId || req.query.zoneId || req.headers['x-zone-id'];
        let docs = [];
        if (zoneId && zoneId !== 'null' && zoneId !== 'undefined' && mongoose.Types.ObjectId.isValid(zoneId)) {
            docs = await FoodDiningBanner.find({ isActive: true, zoneId: new mongoose.Types.ObjectId(zoneId) })
                .sort({ sortOrder: 1, createdAt: -1 })
                .lean();
            if (!docs.length) {
                docs = await FoodDiningBanner.find({ isActive: true, $or: [{ zoneId: null }, { zoneId: { $exists: false } }] })
                    .sort({ sortOrder: 1, createdAt: -1 })
                    .lean();
            }
        } else {
            docs = await FoodDiningBanner.find({ isActive: true, $or: [{ zoneId: null }, { zoneId: { $exists: false } }] })
                .sort({ sortOrder: 1, createdAt: -1 })
                .lean();
        }
        return sendResponse(res, 200, 'Dining banners fetched', { banners: docs });
    } catch (error) {
        next(error);
    }
};

export const getPublicExploreIconsController = async (req, res, next) => {
    try {
        const zoneId = req.zoneId || req.query.zoneId || req.headers['x-zone-id'];
        let docs = [];
        if (zoneId && zoneId !== 'null' && zoneId !== 'undefined' && mongoose.Types.ObjectId.isValid(zoneId)) {
            docs = await FoodExploreIcon.find({ isActive: true, zoneId: new mongoose.Types.ObjectId(zoneId) })
                .sort({ sortOrder: 1, createdAt: -1 })
                .lean();
            if (!docs.length) {
                docs = await FoodExploreIcon.find({ isActive: true, $or: [{ zoneId: null }, { zoneId: { $exists: false } }] })
                    .sort({ sortOrder: 1, createdAt: -1 })
                    .lean();
            }
        } else {
            docs = await FoodExploreIcon.find({ isActive: true, $or: [{ zoneId: null }, { zoneId: { $exists: false } }] })
                .sort({ sortOrder: 1, createdAt: -1 })
                .lean();
        }
        const items = docs.map(({ targetPath, sortOrder, ...rest }) => ({ ...rest, link: targetPath, order: sortOrder }));
        return sendResponse(res, 200, 'Explore icons fetched', { items });
    } catch (error) {
        next(error);
    }
};


export const getPublicGourmetController = async (req, res, next) => {
    try {
        const zoneId = req.zoneId || req.query.zoneId || req.headers['x-zone-id'];
        const toRestaurants = (docs) => (docs || [])
            .filter((d) => d && d.restaurant && d.restaurant._id)
            .map((d) => ({
                ...d.restaurant,
                _id: d.restaurant._id,
                mongoId: d.restaurant._id,
                restaurantId: d.restaurant._id,
                zoneId: d.restaurant.zoneId,
                priority: d.priority,
                restaurant: d.restaurant
            }));

        let restaurants = [];
        if (zoneId && zoneId !== 'null' && zoneId !== 'undefined' && mongoose.Types.ObjectId.isValid(zoneId)) {
            const zoneObjId = new mongoose.Types.ObjectId(zoneId);
            let docs = await getPublicGourmetRestaurants({ zoneId: zoneObjId });
            if (!docs.length) {
                docs = await getPublicGourmetRestaurants({ $or: [{ zoneId: null }, { zoneId: { $exists: false } }] });
            }
            restaurants = toRestaurants(docs);
        } else {
            const docs = await getPublicGourmetRestaurants({ $or: [{ zoneId: null }, { zoneId: { $exists: false } }] });
            restaurants = toRestaurants(docs);
        }

        return sendResponse(res, 200, 'Gourmet restaurants fetched', { restaurants });
    } catch (error) {
        next(error);
    }
};

export const getPublicLandingSettingsController = async (req, res, next) => {
    try {
        const { zoneId } = req.query;
        const settings = await getLandingSettings();
        const ids = settings?.recommendedRestaurantIds || [];
        let recommendedRestaurants = [];
        if (Array.isArray(ids) && ids.length > 0 && zoneId && mongoose.Types.ObjectId.isValid(zoneId)) {
            const zoneObjId = new mongoose.Types.ObjectId(zoneId);
            const validIds = ids
                .filter((id) => id && mongoose.Types.ObjectId.isValid(id))
                .map((id) => new mongoose.Types.ObjectId(id));

            if (validIds.length > 0) {
                recommendedRestaurants = await FoodRestaurant.find({
                    _id: { $in: validIds },
                    status: 'approved',
                    $or: [
                        { zoneId: zoneObjId },
                        { zoneId: String(zoneId) }
                    ]
                })
                .select('restaurantName area city profileImage coverImages menuImages slug rating cuisines pureVegRestaurant zoneId')
                .lean();
            }
        }
        const payload = {
            ...settings,
            recommendedRestaurantIds: ids,
            recommendedRestaurants
        };
        return sendResponse(res, 200, 'Landing settings fetched', payload);
    } catch (error) {
        next(error);
    }
};
