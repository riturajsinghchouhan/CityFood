import mongoose from 'mongoose';
import {
    listDiningBanners,
    createDiningBannersFromFiles,
    deleteDiningBanner,
    updateDiningBannerOrder,
    toggleDiningBannerStatus
} from '../services/diningBanner.service.js';
import { FoodDiningBanner } from '../models/diningBanner.model.js';
import { sendResponse, sendError } from '../../../../utils/response.js';
import { ValidationError } from '../../../../core/auth/errors.js';

const isFranchiseRole = (req) => String(req.user?.role || '').toUpperCase() === 'FRANCHISE_OWNER' || Boolean(req.franchise);

const getFranchiseZoneId = (req) => {
    const raw = req.franchise?.zoneId || req.zoneId;
    if (!raw) return null;
    return typeof raw === 'object' && raw._id ? String(raw._id) : String(raw);
};

export const listDiningBannersController = async (req, res, next) => {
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
        const data = await listDiningBanners(filter);
        return sendResponse(res, 200, 'Dining banners fetched successfully', { banners: data });
    } catch (error) {
        next(error);
    }
};

export const uploadDiningBannersController = async (req, res, next) => {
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
            diningType: req.body.diningType,
            zoneId: resolvedZoneId
        };

        const results = await createDiningBannersFromFiles(req.files, meta);
        const banners = (results || []).filter(r => r.success && r.banner).map(r => r.banner);
        const errors = (results || []).filter(r => !r.success).map(r => r.error);
        return sendResponse(res, 201, 'Dining banners uploaded', { banners, results, errors });
    } catch (error) {
        next(error);
    }
};

const verifyBannerOwnership = async (id, req) => {
    if (!isFranchiseRole(req)) return { allowed: true };
    const fZoneId = getFranchiseZoneId(req);
    const banner = await FoodDiningBanner.findById(id).select('zoneId').lean();
    if (!banner) return { allowed: true, notFound: true };
    const bannerZone = banner.zoneId ? String(banner.zoneId) : null;
    if (bannerZone !== String(fZoneId)) {
        return { allowed: false };
    }
    return { allowed: true };
};

export const deleteDiningBannerController = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new ValidationError('Banner id is required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only delete banners belonging to your assigned zone');
        }

        const result = await deleteDiningBanner(id);
        return sendResponse(res, 200, result.deleted ? 'Dining banner deleted' : 'Dining banner not found', result);
    } catch (error) {
        next(error);
    }
};

export const updateDiningBannerOrderController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { order } = req.body;
        const sortOrder = Number(order);
        if (!id || Number.isNaN(sortOrder)) {
            throw new ValidationError('id and numeric order are required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only update banners belonging to your assigned zone');
        }

        const updated = await updateDiningBannerOrder(id, sortOrder);
        return sendResponse(res, 200, 'Dining banner order updated', updated);
    } catch (error) {
        next(error);
    }
};

export const toggleDiningBannerStatusController = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new ValidationError('Banner id is required');
        }

        const check = await verifyBannerOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only modify banners belonging to your assigned zone');
        }

        const banner = await FoodDiningBanner.findById(id).select('isActive').lean();
        if (!banner) {
            throw new ValidationError('Dining banner not found');
        }
        const updated = await toggleDiningBannerStatus(id, !banner.isActive);
        return sendResponse(res, 200, 'Dining banner status updated', updated);
    } catch (error) {
        next(error);
    }
};
