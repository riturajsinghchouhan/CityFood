import { FoodDiningBanner } from '../models/diningBanner.model.js';
import { uploadBannerImage } from '../../../../services/upload.service.js';

export const listDiningBanners = async (filter = {}) => {
    return FoodDiningBanner.find(filter).sort({ sortOrder: 1, createdAt: 1 }).lean();
};

export const createDiningBannersFromFiles = async (files, meta = {}) => {
    if (!files || !files.length) {
        return [];
    }

    const results = [];

    for (const file of files) {
        try {
            const imageUrl = await uploadBannerImage(file.buffer);

            const banner = await FoodDiningBanner.create({
                imageUrl: imageUrl,
                publicId: null,
                title: meta.title,
                ctaText: meta.ctaText,
                ctaLink: meta.ctaLink,
                diningType: meta.diningType,
                zoneId: meta.zoneId,
                sortOrder: meta.sortOrder ?? 0,
                isActive: true,
            });

            results.push({ success: true, banner: banner.toObject() });
        } catch (error) {
            results.push({ success: false, error: error.message });
        }
    }

    return results;
};

export const deleteDiningBanner = async (id) => {
    const doc = await FoodDiningBanner.findById(id);
    if (!doc) {
        return { deleted: false };
    }

    if (doc.publicId) {
        // publicId is legacy from cloudinary
    }

    await doc.deleteOne();
    return { deleted: true };
};

export const updateDiningBannerOrder = async (id, sortOrder) => {
    const updated = await FoodDiningBanner.findByIdAndUpdate(
        id,
        { sortOrder },
        { new: true }
    ).lean();
    return updated;
};

export const toggleDiningBannerStatus = async (id, isActive) => {
    const updated = await FoodDiningBanner.findByIdAndUpdate(
        id,
        { isActive },
        { new: true }
    ).lean();
    return updated;
};

