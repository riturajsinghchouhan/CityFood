import { FoodOrder } from '../../orders/models/order.model.js';
import { FranchiseMessage } from '../models/franchiseMessage.model.js';
import { ValidationError } from '../../../../core/auth/errors.js';
import { createInboxNotifications } from '../../../../core/notifications/notification.service.js';
import { notifyOwnersSafely } from '../../../../core/notifications/firebase.service.js';
import { getIO, rooms } from '../../../../config/socket.js';
import { logger } from '../../../../utils/logger.js';

const paginationMeta = ({ page = 1, limit = 20 } = {}) => {
    const nextPage = Math.max(1, Number(page) || 1);
    const nextLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    return { page: nextPage, limit: nextLimit, skip: (nextPage - 1) * nextLimit };
};

/** Every user who has ever ordered under this franchise's zone. */
async function listFranchiseCustomerIds(franchiseId) {
    return FoodOrder.distinct('userId', { franchiseId });
}

const emitRealtime = (userIds = [], { franchiseMessageId, title, message, link, createdAt }) => {
    const io = getIO();
    if (!io) return;
    const payload = { id: String(franchiseMessageId), title, message, link: link || '', createdAt };
    for (const userId of userIds) {
        io.to(rooms.user(String(userId))).emit('admin_notification', payload);
    }
};

export async function sendFranchiseMessage(franchise, franchiseUserId, { title, message, link = '' }) {
    const cleanTitle = String(title || '').trim();
    const cleanMessage = String(message || '').trim();
    if (!cleanTitle) throw new ValidationError('Title is required');
    if (!cleanMessage) throw new ValidationError('Message is required');

    const userIds = await listFranchiseCustomerIds(franchise._id);
    if (!userIds.length) {
        throw new ValidationError('No customers have ordered from your franchise yet');
    }

    const franchiseMessage = await FranchiseMessage.create({
        franchiseId: franchise._id,
        title: cleanTitle,
        message: cleanMessage,
        link: String(link || '').trim(),
        createdBy: franchiseUserId,
        targetCount: userIds.length
    });

    await createInboxNotifications({
        notifications: userIds.map((userId) => ({
            ownerType: 'USER',
            ownerId: userId,
            title: cleanTitle,
            message: cleanMessage,
            link: franchiseMessage.link,
            category: 'franchise',
            source: 'FRANCHISE_MESSAGE',
            broadcastId: franchiseMessage._id,
            metadata: { franchiseId: String(franchise._id), franchiseName: franchise.name || '' }
        }))
    });

    emitRealtime(userIds, franchiseMessage);

    notifyOwnersSafely(
        userIds.map((userId) => ({ ownerType: 'USER', ownerId: String(userId) })),
        {
            title: cleanTitle,
            body: cleanMessage,
            data: { type: 'franchise_message', franchiseMessageId: String(franchiseMessage._id), link: franchiseMessage.link }
        }
    ).catch((error) => {
        logger.warn(`Franchise message push failed for ${String(franchiseMessage._id)}: ${error.message}`);
    });

    return { franchiseMessage, targetCount: userIds.length };
}

export async function listFranchiseMessages(franchise, { page = 1, limit = 20 } = {}) {
    const { skip, ...meta } = paginationMeta({ page, limit });
    const filter = { franchiseId: franchise._id };

    const [items, total] = await Promise.all([
        FranchiseMessage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(meta.limit).lean(),
        FranchiseMessage.countDocuments(filter)
    ]);

    return {
        items,
        pagination: { page: meta.page, limit: meta.limit, total, totalPages: Math.max(1, Math.ceil(total / meta.limit)) }
    };
}
