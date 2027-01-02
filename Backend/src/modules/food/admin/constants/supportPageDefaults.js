/** Shown on a role's Help & Support page until the admin saves it. */
const COMMON = { title: 'Help & Support', hoursLabel: 'Business Hours', content: '' };
const SECURITY_NOTE = {
    noteTitle: 'Secure Support',
    note: 'Our support staff will never ask for your password or financial credentials.'
};

export const SUPPORT_PAGE_DEFAULTS = {
    support_user: {
        ...COMMON,
        ...SECURITY_NOTE,
        subtitle: 'Customer Information',
        emailLabel: 'Customer Support',
        phoneLabel: 'Customer Helpline',
        faqTitle: 'Customer FAQs',
        faqs: [
            {
                question: 'How do I place an order?',
                answer: 'Browse restaurants, add items to your cart, and proceed to checkout. Select your delivery address and payment method, then confirm your order.'
            },
            {
                question: 'Can I modify or cancel my order?',
                answer: 'You can modify or cancel your order within 5 minutes of placing it. After that, please contact support for assistance.'
            }
        ]
    },
    support_restaurant: {
        ...COMMON,
        ...SECURITY_NOTE,
        subtitle: 'Restaurant Partner Information',
        emailLabel: 'Merchant Support',
        phoneLabel: 'Merchant Helpline',
        faqTitle: 'Merchant FAQs',
        faqs: [
            {
                question: 'How to update menu prices?',
                answer: "You can update prices instantly through the 'Menu Management' section in your portal."
            },
            {
                question: 'Delay in payout settlement?',
                answer: 'Payouts are settled within 48 hours of order completion. Contact support for delays exceeding 3 days.'
            },
            {
                question: 'Technical issue with tablet?',
                answer: 'Restart the app and check internet connectivity. If issue persists, call our technical helpline.'
            }
        ]
    },
    support_delivery: {
        ...COMMON,
        noteTitle: '',
        note: '',
        subtitle: 'Delivery Partner Information',
        emailLabel: 'Delivery Support',
        phoneLabel: 'Delivery Helpline',
        faqTitle: 'Delivery FAQs',
        faqs: [
            {
                question: 'How to resolve login issues?',
                answer: "Ensure you're using the correct registered mobile number. If the issue persists, contact our helpline for an instant OTP reset."
            },
            {
                question: 'Delay in payout settlement?',
                answer: 'Payouts are settled according to your active withdrawal cycle. Contact support for delays exceeding 48 hours.'
            },
            {
                question: 'Technical issue with app?',
                answer: 'Restart the app and check internet connectivity. Make sure your app is updated to the latest version.'
            }
        ]
    }
};
