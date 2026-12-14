import mongoose from 'mongoose';
import { FoodFranchiseUser } from '../models/franchiseUser.model.js';
import { FoodFranchise } from '../models/franchise.model.js';
import { sendError } from '../../../../utils/response.js';
import { runInFranchiseScope } from '../../../../core/franchiseScope/franchiseScope.js';
import { FRANCHISE_ROLE } from '../services/franchiseAuth.service.js';
import { isHqPayingPartners } from '../services/franchiseFinance.service.js';

/**
 * Lets a franchise owner use the HQ admin APIs (/v1/food/admin/*) for its own zone only.
 *
 * - Reads are allowed except a few HQ-only areas; the data itself is limited to the zone by the
 *   franchise scope plugin, so lists, details, reports and dashboards show only the zone.
 * - Writes are allowed only for operational actions (approve, edit restaurants / food / riders,
 *   orders, payouts, coupons ...). App-wide settings (categories, zones, fees, banners, referral,
 *   sub-admins, payments) stay with HQ.
 * - A suspended franchise can only read.
 * HQ admins pass straight through, unless a read sends the X-Franchise-Filter header (see hqFranchiseFilter).
 */

const HQ_ONLY = [
    /^\/sub-admins/, /^\/payments\//, /^\/operational-data/, /^\/upload-settings/, /^\/pages-social-media/,
    /^\/referral-settings/, /^\/notifications\/broadcast/, /^\/dining\//,
    /^\/safety-emergency-reports/, /^\/contact-messages/, /^\/inquiries/, /^\/restaurant-commissions\/global/
];

const ID = '[^/]+';
const re = (s) => new RegExp(`^${s.replace(/:id/g, ID)}/?$`);

const ALLOWED_WRITES = [
    ['POST', '/app-intro-ads'],
    ['PATCH', '/app-intro-ads/:id'],
    ['PATCH', '/app-intro-ads/:id/toggle'],
    ['DELETE', '/app-intro-ads/:id'],
    ['PATCH', '/app-intro-ads/order'],
    ['POST', '/hero-banners/multiple'],
    ['DELETE', '/hero-banners/:id'],
    ['PATCH', '/hero-banners/:id/order'],
    ['PATCH', '/hero-banners/:id/status'],
    ['PATCH', '/hero-banners/:id/link-restaurants'],
    ['PATCH', '/hero-banners/landing/settings'],
    ['GET', '/hero-banners/under-250'],
    ['POST', '/hero-banners/under-250/multiple'],
    ['DELETE', '/hero-banners/under-250/:id'],
    ['PATCH', '/hero-banners/under-250/:id/order'],
    ['PATCH', '/hero-banners/under-250/:id/status'],
    ['GET', '/hero-banners/ads'],
    ['POST', '/hero-banners/ads/multiple'],
    ['DELETE', '/hero-banners/ads/:id'],
    ['PATCH', '/hero-banners/ads/:id/order'],
    ['PATCH', '/hero-banners/ads/:id/status'],
    ['GET', '/hero-banners/landing/explore-more'],
    ['POST', '/hero-banners/landing/explore-more'],
    ['DELETE', '/hero-banners/landing/explore-more/:id'],
    ['PATCH', '/hero-banners/landing/explore-more/:id/status'],
    ['PATCH', '/hero-banners/landing/explore-more/:id/order'],
    ['PATCH', '/hero-banners/landing/explore-more/:id'],
    ['GET', '/hero-banners/gourmet'],
    ['POST', '/hero-banners/gourmet'],
    ['DELETE', '/hero-banners/gourmet/:id'],
    ['PATCH', '/hero-banners/gourmet/:id/order'],
    ['PATCH', '/hero-banners/gourmet/:id/status'],
    ['POST', '/restaurants'],
    ['PATCH', '/restaurants/:id'],
    ['PATCH', '/restaurants/:id/(status|location|outlet-timings|menu|approve|reject|zone-rank)'],
    ['DELETE', '/restaurants/:id'],
    ['PATCH', '/restaurants/complaints/:id'],
    ['POST', '/restaurant-commissions'],
    ['PATCH', '/restaurant-commissions/:id(/toggle)?'],
    ['DELETE', '/restaurant-commissions/:id'],
    ['PATCH', '/categories/:id/(approve|reject)'],
    ['PATCH', '/addons/:id(/approve|/reject)?'],
    ['PATCH', '/foods/bulk-approve'],
    ['PATCH', '/foods/:id/(approve|reject)'],
    ['POST', '/foods'],
    ['PATCH', '/foods/:id'],
    ['DELETE', '/foods/:id'],
    ['POST', '/menu/.*'],
    ['POST', '/offers'],
    ['PATCH', '/offers/:id/cart-visibility'],
    ['DELETE', '/offers/:id'],
    ['PATCH', '/withdrawals/:id'],
    ['PATCH', '/delivery/withdrawals/:id'],
    ['POST', '/payouts/mark-as-paid'],
    ['POST', '/delivery/payouts/mark-as-paid'],
    ['POST', '/delivery/:id/cash-limit/settle'],
    ['PATCH', '/delivery/:id(/(approve|reject|availability))?'],
    ['DELETE', '/delivery/:id'],
    ['POST', '/delivery/bonus'],
    ['PATCH', '/support-tickets/:id'],
    ['PATCH', '/delivery/support-tickets/:id'],
    ['PATCH', '/orders/:id/status'],
    ['POST', '/orders/:id/(assign-delivery|resend-notification)'],
    ['DELETE', '/orders/:id'],
    ['PATCH', '/delivery-cash-limit']
].map(([method, path]) => ({ method, pattern: re(path) }));

/** Restaurant / rider payouts and rider cash. HQ takes these over while it pays the partners itself. */
const PARTNER_MONEY_WRITES = [
    ['PATCH', '/withdrawals/:id'],
    ['PATCH', '/delivery/withdrawals/:id'],
    ['POST', '/payouts/mark-as-paid'],
    ['POST', '/delivery/payouts/mark-as-paid'],
    ['POST', '/delivery/:id/cash-limit/settle']
].map(([method, path]) => ({ method, pattern: re(path) }));

const isPartnerMoneyWrite = (method, path) => PARTNER_MONEY_WRITES.some((w) => w.method === method && w.pattern.test(path));

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function isAllowedForFranchise(method, path) {
    if (HQ_ONLY.some((p) => p.test(path))) return false;
    if (READ_METHODS.has(method)) return true;
    return ALLOWED_WRITES.some((w) => w.method === method && w.pattern.test(path));
}

/**
 * HQ "view as franchise" filter: a read with `X-Franchise-Filter: <franchiseId>` runs inside that
 * franchise's scope, so lists and reports show only its zone, exactly as the franchise owner sees them.
 * Writes ignore the header, so HQ actions are never narrowed by a filter left on in the UI.
 */
async function hqFranchiseFilter(req, res, next) {
    const franchiseId = String(req.get('x-franchise-filter') || '').trim();
    if (!franchiseId || franchiseId === 'all' || !READ_METHODS.has(req.method)) return next();

    // Own (Admin-operated, non-franchise) scope
    if (franchiseId.toLowerCase() === 'own') {
        try {
            const franchiseZoneIds = await FoodFranchise.distinct('zoneId', { isTerminated: false });
            const { FoodZone } = await import('../../admin/models/zone.model.js');
            const ownZones = await FoodZone.find({ _id: { $nin: franchiseZoneIds } }).distinct('_id');
            return runInFranchiseScope({ isOwn: true, ownZoneIds: ownZones }, () => next());
        } catch (error) {
            return next(error);
        }
    }

    // All Franchises scope (only records that belong to any active franchise)
    if (franchiseId.toLowerCase() === 'all_franchises') {
        try {
            const franchiseZoneIds = await FoodFranchise.distinct('zoneId', { isTerminated: false });
            return runInFranchiseScope({ isAllFranchises: true, franchiseZoneIds }, () => next());
        } catch (error) {
            return next(error);
        }
    }

    if (!mongoose.isValidObjectId(franchiseId)) return sendError(res, 400, 'Invalid franchise filter');
    try {
        const franchise = await FoodFranchise.findById(franchiseId).select('zoneId').lean();
        if (!franchise) return sendError(res, 404, 'Franchise not found');
        req.query.zoneId = String(franchise.zoneId);
        req.zoneId = String(franchise.zoneId);
        return runInFranchiseScope({ franchiseId: franchise._id, zoneId: franchise.zoneId }, () => next());
    } catch (error) {
        return next(error);
    }
}

export const franchiseAdminGate = async (req, res, next) => {
    if (String(req.user?.role || '').toUpperCase() !== FRANCHISE_ROLE) return hqFranchiseFilter(req, res, next);
    try {
        const user = await FoodFranchiseUser.findById(req.user.userId).select('franchiseId isActive').lean();
        if (!user || !user.isActive) return sendError(res, 401, 'This franchise login is disabled');
        const franchise = await FoodFranchise.findById(user.franchiseId).lean();
        if (!franchise || franchise.status === 'terminated') return sendError(res, 401, 'This franchise is no longer active');

        if (!isAllowedForFranchise(req.method, req.path)) {
            return sendError(res, 403, 'This section is managed by HQ');
        }
        if (isPartnerMoneyWrite(req.method, req.path) && (await isHqPayingPartners())) {
            return sendError(res, 403, 'HQ pays restaurants and delivery partners directly now');
        }
        if (franchise.status === 'suspended' && !READ_METHODS.has(req.method)) {
            return sendError(res, 403, 'Your franchise is suspended. Clear your dues with HQ to make changes.');
        }

        // Existing admin services read the zone from the query; pin it to the franchise zone.
        const zoneId = String(franchise.zoneId);
        req.query.zoneId = zoneId;
        req.zoneId = zoneId;
        if (req.method === 'POST' && req.path === '/restaurants' && req.body) req.body.zoneId = zoneId;
        if (req.method === 'POST' && req.path === '/app-intro-ads' && req.body) req.body.zoneId = zoneId;
        if (req.method === 'POST' && req.path.startsWith('/hero-banners') && req.body) req.body.zoneId = zoneId;
        req.franchise = franchise;
        req.franchiseUserId = user._id;

        return runInFranchiseScope({ franchiseId: franchise._id, zoneId: franchise.zoneId }, () => next());
    } catch (error) {
        return next(error);
    }
};
