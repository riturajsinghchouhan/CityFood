import { FoodLandingSettings } from '../models/landingSettings.model.js';

export const getLandingSettings = async () => {
    let doc = await FoodLandingSettings.findOne().lean();
    if (!doc) {
        doc = (await FoodLandingSettings.create({})).toObject();
    }
    return doc;
};

export const updateLandingSettings = async (payload, options = {}) => {
    let updatePayload = { ...payload };

    if (options.franchiseZoneId && Array.isArray(updatePayload.recommendedRestaurantIds)) {
        const { FoodRestaurant } = await import('../../restaurant/models/restaurant.model.js');
        const franchiseRestaurantIds = (await FoodRestaurant.find({ zoneId: options.franchiseZoneId }).distinct('_id')).map(String);
        const franchiseRestaurantSet = new Set(franchiseRestaurantIds);

        // Keep non-franchise-zone restaurants from existing doc
        const currentDoc = await FoodLandingSettings.findOne().lean();
        const existingIds = (currentDoc?.recommendedRestaurantIds || []).map(String);
        const preservedOtherZoneIds = existingIds.filter(id => !franchiseRestaurantSet.has(id));

        // Only allow new IDs that actually belong to this franchise's zone
        const submittedFranchiseIds = updatePayload.recommendedRestaurantIds
            .map(String)
            .filter(id => franchiseRestaurantSet.has(id));

        updatePayload.recommendedRestaurantIds = [...preservedOtherZoneIds, ...submittedFranchiseIds];
    }

    const doc = await FoodLandingSettings.findOneAndUpdate({}, updatePayload, {
        new: true,
        upsert: true
    }).lean();
    return doc;
};

