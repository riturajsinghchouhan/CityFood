import { FoodPageContent } from '../models/pageContent.model.js';
import { FoodBusinessSettings } from '../models/businessSettings.model.js';
import { SUPPORT_PAGE_DEFAULTS } from '../constants/supportPageDefaults.js';
import { ValidationError } from '../../../../core/auth/errors.js';

const normalizeKey = (key) => String(key || '').trim().toLowerCase();

const decodeHtmlEntities = (value) => {
    if (value === null || value === undefined) return value;
    let s = String(value);
    if (!s.includes('&')) return s;
    return s
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'");
};

const normalizeLegalForResponse = (legal) => {
    if (!legal || typeof legal !== 'object') return legal;
    const title = legal.title ?? '';
    const content = decodeHtmlEntities(legal.content ?? '');
    return { ...legal, title, content };
};

const normalizeAboutForResponse = (about) => {
    if (!about || typeof about !== 'object') return about;
    return {
        ...about,
        appName: decodeHtmlEntities(about.appName ?? ''),
        version: decodeHtmlEntities(about.version ?? ''),
        description: decodeHtmlEntities(about.description ?? ''),
        logo: decodeHtmlEntities(about.logo ?? '')
    };
};

export const isSupportPageKey = (key) => Object.hasOwn(SUPPORT_PAGE_DEFAULTS, key);

const SUPPORT_TEXT_LIMITS = {
    title: 100, subtitle: 100,
    email: 100, emailLabel: 100,
    phone: 20, phoneLabel: 100,
    hours: 200, hoursLabel: 100,
    faqTitle: 100,
    noteTitle: 100, note: 500,
    content: 50000
};
const MAX_SUPPORT_FAQS = 30;

const getSupportPage = async (key, doc) => {
    if (doc?.support) return doc.support;
    // Not saved yet: default text, with the contact details that used to live in Business Settings.
    const business = await FoodBusinessSettings.findOne().select('supportEmail supportPhone supportHours').lean();
    const page = {
        ...SUPPORT_PAGE_DEFAULTS[key],
        email: business?.supportEmail || '',
        phone: business?.supportPhone || '',
        hours: business?.supportHours || ''
    };
    // Pages saved by the earlier title + content editor showed that content instead of the FAQs.
    const legacy = normalizeLegalForResponse(doc?.legal);
    if (legacy?.title) page.title = legacy.title;
    if (legacy?.content) {
        page.content = legacy.content;
        page.faqs = [];
    }
    return page;
};

export const getPublicPageByKey = async (key) => {
    const k = normalizeKey(key);
    const doc = await FoodPageContent.findOne({ key: k }).lean();
    if (isSupportPageKey(k)) return { key: k, data: await getSupportPage(k, doc) };
    if (!doc) return { key: k, data: null };
    if (k === 'about') return { key: k, data: normalizeAboutForResponse(doc.about || null) };
    return { key: k, data: normalizeLegalForResponse(doc.legal || null) };
};

export const getAdminPageByKey = async (key) => getPublicPageByKey(key);

export const upsertLegalPage = async (key, payload, updatedBy) => {
    const k = normalizeKey(key);
    const allowedKeys = [
        'terms', 'terms_user', 'terms_restaurant', 'terms_delivery',
        'privacy', 'privacy_user', 'privacy_restaurant', 'privacy_delivery',
        'refund', 'shipping', 'cancellation'
    ];
    if (!allowedKeys.includes(k)) {
        throw new ValidationError('Invalid page key');
    }
    const title = String(payload?.title || '').trim();
    const content = decodeHtmlEntities(String(payload?.content || '')).trim();

    const doc = await FoodPageContent.findOneAndUpdate(
        { key: k },
        {
            $set: {
                key: k,
                legal: { title, content },
                about: undefined,
                updatedBy: updatedBy || null,
                updatedByRole: 'ADMIN'
            }
        },
        { upsert: true, new: true }
    ).lean();

    return { key: k, data: normalizeLegalForResponse(doc?.legal || null) };
};

export const upsertSupportPage = async (key, payload, updatedBy) => {
    const k = normalizeKey(key);
    if (!isSupportPageKey(k)) throw new ValidationError('Invalid page key');

    const text = (value) => decodeHtmlEntities(String(value ?? '')).trim();
    const support = {};
    for (const [field, max] of Object.entries(SUPPORT_TEXT_LIMITS)) {
        support[field] = text(payload?.[field]);
        if (support[field].length > max) throw new ValidationError(`${field} is too long (max ${max} characters)`);
    }
    if (!support.title) throw new ValidationError('Title is required');
    if (support.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(support.email)) {
        throw new ValidationError('Invalid support email address');
    }
    if (support.phone) {
        const digits = support.phone.replace(/\D/g, '');
        if (!/^\+?[\d\s-]+$/.test(support.phone) || digits.length < 7 || digits.length > 15) {
            throw new ValidationError('Invalid support phone number (7-15 digits required)');
        }
    }

    support.faqs = (Array.isArray(payload?.faqs) ? payload.faqs : [])
        .map((faq) => ({ question: text(faq?.question), answer: text(faq?.answer) }))
        .filter((faq) => faq.question || faq.answer);
    if (support.faqs.length > MAX_SUPPORT_FAQS) throw new ValidationError(`Maximum ${MAX_SUPPORT_FAQS} FAQs allowed`);
    if (support.faqs.some((faq) => !faq.question || !faq.answer)) {
        throw new ValidationError('Every FAQ needs both a question and an answer');
    }
    if (support.faqs.some((faq) => faq.question.length > 300 || faq.answer.length > 2000)) {
        throw new ValidationError('FAQ is too long (question max 300, answer max 2000 characters)');
    }

    const doc = await FoodPageContent.findOneAndUpdate(
        { key: k },
        { $set: { key: k, support, updatedBy: updatedBy || null, updatedByRole: 'ADMIN' } },
        { upsert: true, new: true }
    ).lean();

    if (k === 'support_user') {
        // The footer, Help Center and Order Help read the customer contact from the public business settings.
        await FoodBusinessSettings.updateOne(
            {},
            { $set: { supportEmail: support.email, supportPhone: support.phone, supportHours: support.hours } },
            { upsert: true, setDefaultsOnInsert: true }
        );
    }

    return { key: k, data: doc.support };
};

export const upsertAboutPage = async (payload, updatedBy) => {
    const appName = decodeHtmlEntities(String(payload?.appName || '')).trim() || 'CityFood';
    const version = decodeHtmlEntities(String(payload?.version || '')).trim() || '1.0.0';
    const description = decodeHtmlEntities(String(payload?.description || '')).trim();
    const logo = decodeHtmlEntities(String(payload?.logo || '')).trim();
    const features = Array.isArray(payload?.features) ? payload.features : [];
    const stats = Array.isArray(payload?.stats) ? payload.stats : [];

    const normalizedFeatures = features.map((f, idx) => ({
        icon: String(f?.icon || 'Heart'),
        title: String(f?.title || ''),
        description: String(f?.description || ''),
        color: String(f?.color || ''),
        bgColor: String(f?.bgColor || ''),
        order: Number.isFinite(Number(f?.order)) ? Number(f.order) : idx
    }));

    const doc = await FoodPageContent.findOneAndUpdate(
        { key: 'about' },
        {
            $set: {
                key: 'about',
                about: { appName, version, description, logo, features: normalizedFeatures, stats },
                legal: undefined,
                updatedBy: updatedBy || null,
                updatedByRole: 'ADMIN'
            }
        },
        { upsert: true, new: true }
    ).lean();

    return { key: 'about', data: normalizeAboutForResponse(doc?.about || null) };
};

