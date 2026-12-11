import mongoose from 'mongoose';

const franchiseMessageSchema = new mongoose.Schema(
    {
        franchiseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'FoodFranchise',
            required: true,
            index: true
        },
        title: {
            type: String,
            required: true,
            trim: true
        },
        message: {
            type: String,
            required: true,
            trim: true
        },
        link: {
            type: String,
            default: '',
            trim: true
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'FoodFranchiseUser',
            required: true
        },
        targetCount: {
            type: Number,
            default: 0
        }
    },
    {
        collection: 'food_franchise_messages',
        timestamps: { createdAt: true, updatedAt: false }
    }
);

franchiseMessageSchema.index({ franchiseId: 1, createdAt: -1 });

export const FranchiseMessage = mongoose.model('FranchiseMessage', franchiseMessageSchema);
