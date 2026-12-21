import mongoose from 'mongoose';
import {
    listExploreIcons,
    createExploreIcon,
    updateExploreIcon,
    deleteExploreIcon,
    toggleExploreIconStatus,
    updateExploreIconOrder
} from '../services/exploreIcon.service.js';
import { FoodExploreIcon } from '../models/exploreIcon.model.js';
import { sendResponse, sendError } from '../../../../utils/response.js';
import { ValidationError } from '../../../../core/auth/errors.js';

const isFranchiseRole = (req) => String(req.user?.role || '').toUpperCase() === 'FRANCHISE_OWNER' || Boolean(req.franchise);

const getFranchiseZoneId = (req) => {
    const raw = req.franchise?.zoneId || req.zoneId;
    if (!raw) return null;
    return typeof raw === 'object' && raw._id ? String(raw._id) : String(raw);
};

/** Normalize item for frontend: expose link, order, and imageUrl (alias for iconUrl) */
const toItem = (doc) => {
    if (!doc) return doc;
    const { targetPath, sortOrder, iconUrl, ...rest } = doc;
    return { ...rest, iconUrl, imageUrl: iconUrl, link: targetPath, order: sortOrder };
};

const verifyIconOwnership = async (id, req) => {
    if (!isFranchiseRole(req)) return { allowed: true };
    const fZoneId = getFranchiseZoneId(req);
    const icon = await FoodExploreIcon.findById(id).select('zoneId').lean();
    if (!icon) return { allowed: true, notFound: true };
    const iconZone = icon.zoneId ? String(icon.zoneId) : null;
    if (iconZone !== String(fZoneId)) {
        return { allowed: false };
    }
    return { allowed: true };
};

export const listExploreMoreController = async (req, res, next) => {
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

        const data = await listExploreIcons(filter);
        const items = data.map(toItem);
        return sendResponse(res, 200, 'Explore more items fetched successfully', { items });
    } catch (error) {
        next(error);
    }
};

export const createExploreMoreController = async (req, res, next) => {
    try {
        const file = req.file;
        const label = (req.body?.label || '').trim();
        const link = (req.body?.link || '').trim();

        if (!file) {
            throw new ValidationError('Image file is required');
        }
        if (!label) {
            throw new ValidationError('Label is required');
        }

        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        let resolvedZoneId = null;
        if (isFranchise) {
            if (!fZoneId || !mongoose.Types.ObjectId.isValid(fZoneId)) {
                return sendError(res, 403, 'Franchise does not have a valid assigned zone');
            }
            resolvedZoneId = fZoneId;
        } else {
            const rawZoneId = (req.body.zoneId && req.body.zoneId !== "null" && req.body.zoneId !== "undefined" && req.body.zoneId !== "global")
                ? req.body.zoneId
                : null;
            resolvedZoneId = (rawZoneId && mongoose.Types.ObjectId.isValid(rawZoneId)) ? rawZoneId : null;
        }

        const created = await createExploreIcon(file, { label, link, zoneId: resolvedZoneId });
        return sendResponse(res, 201, 'Explore more item created successfully', toItem(created));
    } catch (error) {
        next(error);
    }
};

export const updateExploreMoreController = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new ValidationError('Item id is required');
        }

        const check = await verifyIconOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only modify items belonging to your assigned zone');
        }

        const payload = {
            file: req.file,
            label: req.body?.label !== undefined ? req.body.label : undefined,
            link: req.body?.link !== undefined ? req.body.link : undefined
        };

        const updated = await updateExploreIcon(id, payload);
        if (!updated) {
            return sendResponse(res, 404, 'Explore more item not found', null);
        }
        return sendResponse(res, 200, 'Explore more item updated successfully', toItem(updated));
    } catch (error) {
        next(error);
    }
};

export const deleteExploreMoreController = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new ValidationError('Item id is required');
        }

        const check = await verifyIconOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only delete items belonging to your assigned zone');
        }

        const result = await deleteExploreIcon(id);
        return sendResponse(
            res,
            200,
            result.deleted ? 'Explore more item deleted' : 'Explore more item not found',
            result
        );
    } catch (error) {
        next(error);
    }
};

/** Toggle isActive (frontend sends empty body) */
export const toggleExploreMoreStatusController = async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!id) {
            throw new ValidationError('Item id is required');
        }

        const check = await verifyIconOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only modify items belonging to your assigned zone');
        }

        const updated = await toggleExploreIconStatus(id);
        if (!updated) {
            return sendResponse(res, 404, 'Explore more item not found', null);
        }
        return sendResponse(res, 200, 'Explore more item status updated', toItem(updated));
    } catch (error) {
        next(error);
    }
};

export const updateExploreMoreOrderController = async (req, res, next) => {
    try {
        const { id } = req.params;
        const order = req.body?.order;
        if (!id) {
            throw new ValidationError('Item id is required');
        }
        if (order === undefined || order === null) {
            throw new ValidationError('order is required');
        }
        const num = Number(order);
        if (Number.isNaN(num)) {
            throw new ValidationError('order must be a number');
        }

        const check = await verifyIconOwnership(id, req);
        if (!check.allowed) {
            return sendError(res, 403, 'You can only modify items belonging to your assigned zone');
        }

        const updated = await updateExploreIconOrder(id, num);
        if (!updated) {
            return sendResponse(res, 404, 'Explore more item not found', null);
        }
        return sendResponse(res, 200, 'Explore more order updated', toItem(updated));
    } catch (error) {
        next(error);
    }
};
