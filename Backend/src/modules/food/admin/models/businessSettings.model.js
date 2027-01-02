import mongoose from 'mongoose';

const businessSettingsSchema = new mongoose.Schema(
    {
        companyName: { type: String, required: true, default: 'CityFood' },
        email: { type: String, required: true, default: 'admin@tuggo.com' },
        phone: {
            countryCode: { type: String, default: '+91' },
            number: { type: String, default: '' }
        },
        address: { type: String, default: '' },
        state: { type: String, default: '' },
        pincode: { type: String, default: '' },
        region: { type: String, default: 'India' },
        fssai: { type: String, default: '' },
        gstin: { type: String, default: '' },
        logo: {
            url: { type: String, default: '' },
            publicId: { type: String, default: '' }
        },
        userLogo: {
            url: { type: String, default: '' },
            publicId: { type: String, default: '' }
        },
        restaurantLogo: {
            url: { type: String, default: '' },
            publicId: { type: String, default: '' }
        },
        deliveryLogo: {
            url: { type: String, default: '' },
            publicId: { type: String, default: '' }
        },
        favicon: {
            url: { type: String, default: '' },
            publicId: { type: String, default: '' }
        },
        // Customer support contact, written when the admin saves the User support page (pageContent.service.js).
        supportEmail: { type: String, default: '' },
        supportPhone: { type: String, default: '' },
        supportHours: { type: String, default: '' },
        termsAndConditionsPdf: {
            url: { type: String, default: '' },
            publicId: { type: String, default: '' }
        },
        onlinePaymentOnly: { type: Boolean, default: false },
        maxCodAmount: { type: Number, default: 0 }, // 0 means no limit
        maintenanceMode: { type: Boolean, default: false },
        customerRegistration: { type: Boolean, default: true },
        restaurantRegistration: { type: Boolean, default: true },
        deliveryRegistration: { type: Boolean, default: true },
        /**
         * true: HQ keeps the restaurant and rider share of franchise orders and pays their withdrawals
         * itself; a franchise gets only its own earning. Stamped on each order when it is placed.
         */
        hqPaysPartners: { type: Boolean, default: false },
        hqPaysPartnersChangedAt: { type: Date, default: null }
    },
    { timestamps: true }
);

export const FoodBusinessSettings = mongoose.model('FoodBusinessSettings', businessSettingsSchema);
