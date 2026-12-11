import { getLandingSettings, updateLandingSettings } from '../services/landingSettings.service.js';
import { sendResponse } from '../../../../utils/response.js';
import { ValidationError } from '../../../../core/auth/errors.js';

export const getAdminLandingSettingsController = async (req, res, next) => {
    try {
        const settings = await getLandingSettings();
        return sendResponse(res, 200, 'Landing settings fetched successfully', settings);
    } catch (error) {
        next(error);
    }
};

// Fields a franchise is allowed to touch via this shared document. Everything else here
// (headline, footer links, stats, app links, etc.) is global HQ "Brand Landing Page" content,
// so a franchise's write payload for those keys is dropped rather than applied.
const FRANCHISE_ALLOWED_KEYS = ['recommendedRestaurantIds'];

export const updateAdminLandingSettingsController = async (req, res, next) => {
    try {
        let payload = req.body || {};
        if (typeof payload !== 'object') {
            throw new ValidationError('Invalid settings payload');
        }
        const isFranchise = String(req.user?.role || '').toUpperCase() === 'FRANCHISE_OWNER' || Boolean(req.franchise);
        const rawZone = req.franchise?.zoneId || req.zoneId;
        const franchiseZoneId = isFranchise && rawZone ? (typeof rawZone === 'object' && rawZone._id ? String(rawZone._id) : String(rawZone)) : null;

        if (isFranchise) {
            payload = Object.fromEntries(
                Object.entries(payload).filter(([key]) => FRANCHISE_ALLOWED_KEYS.includes(key))
            );
        }

        const updated = await updateLandingSettings(payload, { franchiseZoneId });
        return sendResponse(res, 200, 'Landing settings updated successfully', updated);
    } catch (error) {
        next(error);
    }
};

