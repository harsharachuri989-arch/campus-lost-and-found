const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema({

    item: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Item',
        required: true
    },

    claimedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    claimDescription: {
        type: String,
        required: true,
        trim: true
    },

    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'received'],
        default: 'pending'
    },

    handoverDate: {
        type: Date,
        default: null
    },

    adminRemark: {
        type: String,
        default: ''
    }

}, { timestamps: true });

const Claim = mongoose.model('Claim', claimSchema);

module.exports = Claim;