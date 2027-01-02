import mongoose from 'mongoose';

const featureSchema = new mongoose.Schema(
    {
        icon: { type: String, default: 'Heart' },
        title: { type: String, default: '' },
        description: { type: String, default: '' },
        color: { type: String, default: '' },
        bgColor: { type: String, default: '' },
        order: { type: Number, default: 0 }
    },
    { _id: false }
);

const legalPageSchema = new mongoose.Schema(
    {
        title: { type: String, default: '' },
        content: { type: String, default: '' } // stored as HTML string
    },
    { _id: false }
);

const aboutPageSchema = new mongoose.Schema(
    {
        appName: { type: String, default: 'CityFood' },
        version: { type: String, default: '1.0.0' },
        description: { type: String, default: '' },
        logo: { type: String, default: '' },
        features: { type: [featureSchema], default: [] },
        stats: { type: Array, default: [] }
    },
    { _id: false }
);

const supportPageSchema = new mongoose.Schema({
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    email: { type: String, default: '' },
    emailLabel: { type: String, default: '' },
    phone: { type: String, default: '' },
    phoneLabel: { type: String, default: '' },
    hours: { type: String, default: '' },
    hoursLabel: { type: String, default: '' },
    faqTitle: { type: String, default: '' },
    faqs: {
        type: [new mongoose.Schema({
            question: { type: String, default: '' },
            answer: { type: String, default: '' }
        }, { _id: false })],
        default: []
    },
    noteTitle: { type: String, default: '' },
    note: { type: String, default: '' },
    content: { type: String, default: '' } // stored as HTML string
}, { _id: false });

const pageContentSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            required: true,
            unique: true,
            index: true,
            enum: [
                'terms', 'terms_user', 'terms_restaurant', 'terms_delivery',
                'privacy', 'privacy_user', 'privacy_restaurant', 'privacy_delivery',
                'refund', 'shipping', 'cancellation', 'about', 'support',
                'support_user', 'support_restaurant', 'support_delivery'
            ]
        },
        legal: { type: legalPageSchema, default: undefined },
        about: { type: aboutPageSchema, default: undefined },
        support: { type: supportPageSchema, default: undefined },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
        updatedByRole: { type: String, default: 'ADMIN' }
    },
    { collection: 'food_page_contents', timestamps: true }
);

export const FoodPageContent = mongoose.model('FoodPageContent', pageContentSchema);
