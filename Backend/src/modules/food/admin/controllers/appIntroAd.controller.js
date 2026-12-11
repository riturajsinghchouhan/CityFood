import mongoose from 'mongoose';
import AppIntroAd from '../models/appIntroAd.model.js';
import { uploadGenericImage, uploadVideoBuffer } from '../../../../services/upload.service.js';

const normalizeToUploadsPath = (value) => {
    if (typeof value !== 'string') return '';

    const trimmed = value.trim();
    if (!trimmed) return '';
    if (/^https:\/\/res\.cloudinary\.com\//i.test(trimmed)) return trimmed;

    try {
        const parsed = new URL(trimmed);
        const matchedPath = parsed.pathname.match(/\/uploads\/([^?#]+)/i);
        if (matchedPath?.[1]) {
            const filename = matchedPath[1].split('/').filter(Boolean).pop();
            return filename ? `/uploads/${filename}` : '';
        }
        return '';
    } catch {
        const normalized = trimmed.replace(/\\/g, '/');
        const matchedPath = normalized.match(/(?:^|\/)uploads\/([^?#]+)/i);
        if (matchedPath?.[1]) {
            const filename = matchedPath[1].split('/').filter(Boolean).pop();
            return filename ? `/uploads/${filename}` : '';
        }
        return '';
    }
};

const serializeAd = (ad) => {
    const payload = ad?.toObject ? ad.toObject() : { ...ad };
    if (payload?.mediaUrl) {
        payload.mediaUrl = normalizeToUploadsPath(payload.mediaUrl) || payload.mediaUrl;
    }
    return payload;
};

const resolveUploadedMedia = async (req) => {
    if (req.files?.media?.[0]) {
        const file = req.files.media[0];
        const mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
        const mediaUrl = mediaType === 'video'
            ? await uploadVideoBuffer(file.buffer, 'app_intro_ads')
            : await uploadGenericImage(file.buffer, 'app_intro_ads');

        return { mediaType, mediaUrl };
    }

    if (req.file) {
        const file = req.file;
        const mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
        const mediaUrl = mediaType === 'video'
            ? await uploadVideoBuffer(file.buffer, 'app_intro_ads')
            : await uploadGenericImage(file.buffer, 'app_intro_ads');

        return { mediaType, mediaUrl };
    }

    return null;
};

const isFranchiseRole = (req) => String(req.user?.role || '').toUpperCase() === 'FRANCHISE_OWNER' || Boolean(req.franchise);

const getFranchiseZoneId = (req) => {
    const raw = req.franchise?.zoneId || req.zoneId;
    if (!raw) return null;
    return typeof raw === 'object' && raw._id ? String(raw._id) : String(raw);
};

export const getAppIntroAds = async (req, res) => {
    try {
        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        const filter = {};
        if (isFranchise && fZoneId && mongoose.Types.ObjectId.isValid(fZoneId)) {
            // A franchise MUST only see ads belonging to its assigned zone
            filter.zoneId = new mongoose.Types.ObjectId(fZoneId);
        } else {
            const { zoneId } = req.query;
            if (zoneId && zoneId !== 'all') {
                if (zoneId === 'global') {
                    filter.$or = [{ zoneId: null }, { zoneId: { $exists: false } }];
                } else if (mongoose.Types.ObjectId.isValid(zoneId)) {
                    filter.zoneId = new mongoose.Types.ObjectId(zoneId);
                }
            }
        }
        const ads = await AppIntroAd.find(filter)
            .populate('restaurantId', 'restaurantName slug onboarding')
            .populate('zoneId', 'name')
            .sort({ order: 1, createdAt: -1 });
        res.status(200).json({ success: true, data: ads.map(serializeAd) });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

export const createAppIntroAd = async (req, res) => {
    try {
        const { title, mediaType, duration, isActive, order, type, startDate, endDate, restaurantId } = req.body;

        const uploadedMedia = await resolveUploadedMedia(req);
        const normalizedBodyMediaUrl = normalizeToUploadsPath(req.body.mediaUrl);
        const resolvedMediaType = uploadedMedia?.mediaType || (mediaType === 'video' ? 'video' : 'image');
        const mediaUrl = uploadedMedia?.mediaUrl || normalizedBodyMediaUrl;

        if (!mediaUrl) {
            return res.status(400).json({ success: false, message: 'Media must be uploaded into /uploads before saving this screen' });
        }

        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        let resolvedZoneId = null;
        if (isFranchise) {
            if (!fZoneId || !mongoose.Types.ObjectId.isValid(fZoneId)) {
                return res.status(403).json({ success: false, message: 'Franchise does not have a valid assigned zone' });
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

        const newAd = new AppIntroAd({
            title,
            mediaUrl,
            mediaType: resolvedMediaType,
            duration: Number(duration) || 3,
            isActive: isActive === 'true' || isActive === true,
            order: Number(order) || 0,
            type: type || 'ad',
            startDate: startDate || null,
            endDate: endDate || null,
            restaurantId: (restaurantId && restaurantId !== "null" && restaurantId !== "undefined") ? restaurantId : null,
            zoneId: resolvedZoneId,
        });

        await newAd.save();
        await newAd.populate('restaurantId', 'restaurantName slug onboarding');
        res.status(201).json({ success: true, data: serializeAd(newAd), message: 'Ad created successfully' });
    } catch (error) {
        console.error('Error creating app intro ad:', error);
        const errorMsg = error?.message || (typeof error === 'object' ? JSON.stringify(error) : String(error));
        res.status(500).json({ success: false, message: 'Server Error', error: errorMsg });
    }
};

export const updateAppIntroAd = async (req, res) => {
    try {
        const { id } = req.params;
        const updates = { ...req.body };
        const uploadedMedia = await resolveUploadedMedia(req);

        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        if (isFranchise) {
            const existingAd = await AppIntroAd.findById(id).lean();
            if (!existingAd) {
                return res.status(404).json({ success: false, message: 'Ad not found' });
            }
            const adZone = existingAd.zoneId ? String(existingAd.zoneId) : null;
            if (adZone !== String(fZoneId)) {
                return res.status(403).json({ success: false, message: 'You can only update ads for your assigned zone' });
            }
            // Protect zoneId from being modified by franchise
            delete updates.zoneId;
        } else if (updates.zoneId !== undefined) {
            updates.zoneId = (updates.zoneId && updates.zoneId !== "null" && updates.zoneId !== "undefined" && updates.zoneId !== "global" && mongoose.Types.ObjectId.isValid(updates.zoneId))
                ? new mongoose.Types.ObjectId(updates.zoneId)
                : null;
        }

        if (uploadedMedia) {
            updates.mediaUrl = uploadedMedia.mediaUrl;
            updates.mediaType = uploadedMedia.mediaType;
        } else if (updates.mediaUrl !== undefined) {
            const normalizedMediaUrl = normalizeToUploadsPath(updates.mediaUrl);
            if (!normalizedMediaUrl) {
                return res.status(400).json({ success: false, message: 'Media URL must point to a file inside /uploads' });
            }
            updates.mediaUrl = normalizedMediaUrl;
        }

        if (updates.duration !== undefined) updates.duration = Number(updates.duration) || 1;
        if (updates.order !== undefined) updates.order = Number(updates.order) || 0;
        if (updates.isActive !== undefined) {
            updates.isActive = updates.isActive === 'true' || updates.isActive === true;
        }
        if (updates.restaurantId !== undefined) {
            updates.restaurantId = (updates.restaurantId && updates.restaurantId !== "null" && updates.restaurantId !== "undefined") ? updates.restaurantId : null;
        }

        const ad = await AppIntroAd.findByIdAndUpdate(id, updates, { new: true })
            .populate('restaurantId', 'restaurantName slug onboarding')
            .populate('zoneId', 'name');

        if (!ad) {
            return res.status(404).json({ success: false, message: 'Ad not found' });
        }

        res.status(200).json({ success: true, data: serializeAd(ad), message: 'Ad updated successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

export const deleteAppIntroAd = async (req, res) => {
    try {
        const { id } = req.params;
        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        if (isFranchise) {
            const existingAd = await AppIntroAd.findById(id).lean();
            if (!existingAd) {
                return res.status(404).json({ success: false, message: 'Ad not found' });
            }
            const adZone = existingAd.zoneId ? String(existingAd.zoneId) : null;
            if (adZone !== String(fZoneId)) {
                return res.status(403).json({ success: false, message: 'You can only delete ads for your assigned zone' });
            }
        }

        const ad = await AppIntroAd.findByIdAndDelete(id);

        if (!ad) {
            return res.status(404).json({ success: false, message: 'Ad not found' });
        }

        res.status(200).json({ success: true, message: 'Ad deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

export const toggleAppIntroAdStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        const ad = await AppIntroAd.findById(id);

        if (!ad) {
            return res.status(404).json({ success: false, message: 'Ad not found' });
        }

        if (isFranchise) {
            const adZone = ad.zoneId ? String(ad.zoneId) : null;
            if (adZone !== String(fZoneId)) {
                return res.status(403).json({ success: false, message: 'You can only modify ads for your assigned zone' });
            }
        }

        ad.isActive = !ad.isActive;
        await ad.save();

        res.status(200).json({ success: true, data: serializeAd(ad), message: `Ad ${ad.isActive ? 'enabled' : 'disabled'} successfully` });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

export const updateAppIntroAdsOrder = async (req, res) => {
    try {
        const { orders } = req.body;

        if (!orders || !Array.isArray(orders)) {
            return res.status(400).json({ success: false, message: 'Invalid orders array' });
        }

        const isFranchise = isFranchiseRole(req);
        const fZoneId = getFranchiseZoneId(req);

        for (const item of orders) {
            if (isFranchise && fZoneId) {
                await AppIntroAd.findOneAndUpdate(
                    { _id: item.id, zoneId: new mongoose.Types.ObjectId(fZoneId) },
                    { order: item.order }
                );
            } else {
                await AppIntroAd.findByIdAndUpdate(item.id, { order: item.order });
            }
        }

        res.status(200).json({ success: true, message: 'Order updated successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};

export const getPublicActiveAds = async (req, res) => {
    try {
        const zoneId = req.zoneId || req.query.zoneId || req.headers['x-zone-id'];
        const now = new Date();
        const dateQuery = {
            $or: [
                { startDate: null, endDate: null },
                { startDate: { $lte: now }, endDate: { $gte: now } },
                { startDate: { $lte: now }, endDate: null },
                { startDate: null, endDate: { $gte: now } }
            ]
        };

        if (zoneId && zoneId !== 'null' && zoneId !== 'undefined' && mongoose.Types.ObjectId.isValid(zoneId)) {
            const zoneObjId = new mongoose.Types.ObjectId(zoneId);
            const zoneAds = await AppIntroAd.find({
                isActive: true,
                zoneId: zoneObjId,
                ...dateQuery
            }).populate('restaurantId', 'restaurantName slug onboarding').sort({ order: 1, createdAt: -1 });

            if (zoneAds.length > 0) {
                return res.status(200).json({ success: true, data: zoneAds.map(serializeAd) });
            }
        }

        const globalAds = await AppIntroAd.find({
            isActive: true,
            $or: [{ zoneId: null }, { zoneId: { $exists: false } }],
            ...dateQuery
        }).populate('restaurantId', 'restaurantName slug onboarding').sort({ order: 1, createdAt: -1 });

        res.status(200).json({ success: true, data: globalAds.map(serializeAd) });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
};
