import mongoose from 'mongoose';
import {
    listHeroBanners,
    createHeroBannersFromFiles,
    deleteHeroBanner,
    updateHeroBannerOrder,
    toggleHeroBannerStatus,
    linkRestaurantsToBanner
} from '../services/heroBanner.service.js';
import { FoodHeroBanner } from '../models/heroBanner.model.js';
import { sendResponse, sendError } from '../../../../utils/response.js';
import { ValidationError } from '../../../../core/auth/errors.js';

const isFranchiseRole = (req) => String(req.user?.role || '').toUpperCase() === 'FRANCHISE_OWNER' || Boolean(req.franchise);

const getFranchiseZoneId = (req) => {
    const raw = req.franchise?.zoneId || req.zoneId;
    if (!raw) return null;
    return typeof raw === 'object' && raw._id ? String(raw._id) : String(raw);
};

export const listHeroBannersController = async (req, res, next) => {
    try {
        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        const filter = {};
        if (isFranchise && fZoneId && mongoose.Types.ObjectId.isValid(fZoneId)) {
            // A franchise MUST only see banners belonging to its assigned zone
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
        const data = await listHeroBanners(filter);
        // Wrap in { banners } to match LandingPageManagement.jsx expectations
        return sendResponse(res, 200, 'Hero banners fetched successfully', { banners: data });
    } catch (error) {
        next(error);
    }
};

export const uploadHeroBannersController = async (req, res, next) => {
    try {
        if (!req.files || !req.files.length) {
            throw new ValidationError('No files uploaded');
        }

        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        let resolvedZoneId = null;
        if (isFranchise) {
            if (!fZoneId || !mongoose.Types.ObjectId.isValid(fZoneId)) {
                return sendError(res, 403, 'Franchise does not have a valid assigned zone');
            }
            resolvedZoneId = new mongoose.Types.ObjectId(fZoneId);
        } else {
            const rawZoneId = (req.body.zoneId && req.body.zoneId !== "null" && req.body.zoneId !== "undefined" && req.body.zoneId !== "global")
                ? req.body.zoneId
                : (req.zoneId || null);
            resolvedZoneId = (rawZoneId && mongoose.Types.ObjectId.isValid(rawZoneId))
                ? new mongoose.Types.ObjectId(rawZoneId)
                : null;
        }

        const meta = {
            title: req.body.title,
            ctaText: req.body.ctaText,
            ctaLink: req.body.ctaLink,
            zoneId: resolvedZoneId
        };

        const results = await createHeroBannersFromFiles(req.files, meta);
        const banners = (results || []).filter(r => r.success && r.banner).map(r => r.banner);
        const errors = (results || []).filter(r => !r.success).map(r => r.error);
        return sendResponse(res, 201, 'Hero banners uploaded', { banners, results, errors });
    } catch (error) {
        next(error);
    }
};

const verifyBannerOwnership = async (id, req) => {
    if (!isFranchiseRole(req)) return { allowed: true };
    const fZoneId = getFranchiseZoneId(req);
    const banner = await FoodHeroBanner.findById(id).select('zoneId').lean();
    if (!banner) return { allowed: true, notFound: true };
    const bannerZone = banner.zoneId ? String(banner.zoneId) : null;
    if (bannerZone !== String(fZoneId)) {
        return { allowed: false };
    }
    return { allowed: true };
};

export const deleteHeroBannerController = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new ValidationError('Banner id is required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only delete banners belonging to your assigned zone');
        }

        const result = await deleteHeroBanner(id);
        return sendResponse(res, 200, result.deleted ? 'Hero banner deleted' : 'Hero banner not found', result);
    } catch (error) {
        next(error);
    }
};

export const updateHeroBannerOrderController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { sortOrder } = req.body;
        if (!id || typeof sortOrder !== 'number') {
            throw new ValidationError('id and numeric sortOrder are required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only update banners belonging to your assigned zone');
        }

        const updated = await updateHeroBannerOrder(id, sortOrder);
        return sendResponse(res, 200, 'Hero banner order updated', updated);
    } catch (error) {
        next(error);
    }
};

export const toggleHeroBannerStatusController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;
        if (!id || typeof isActive !== 'boolean') {
            throw new ValidationError('id and boolean isActive are required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only modify banners belonging to your assigned zone');
        }

        const updated = await toggleHeroBannerStatus(id, isActive);
        return sendResponse(res, 200, 'Hero banner status updated', updated);
    } catch (error) {
        next(error);
    }
};

export const linkRestaurantsToBannerController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { restaurantIds } = req.body;
        if (!id || !Array.isArray(restaurantIds)) {
            throw new ValidationError('id and restaurantIds array are required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only modify banners belonging to your assigned zone');
        }

        const updated = await linkRestaurantsToBanner(id, restaurantIds);
        return sendResponse(res, 200, 'Restaurants linked to banner successfully', updated);
    } catch (error) {
        next(error);
    }
};


