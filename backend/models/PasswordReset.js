const mongoose = require('mongoose');

const passwordResetSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true
    },

    otpHash: {
        type: String,
        required: true
    },

    expiresAt: {
        type: Date,
        required: true
    },

    attempts: {
        type: Number,
        default: 0
    },

    verified: {
        type: Boolean,
        default: false
    },

    resetTokenHash: {
        type: String
    },

    resetTokenExpiresAt: {
        type: Date
    }
}, {
    timestamps: true
});

// Automatically delete expired reset records.
passwordResetSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

module.exports = mongoose.model('PasswordReset', passwordResetSchema);