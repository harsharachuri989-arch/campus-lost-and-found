const express = require('express');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const PasswordReset = require('../models/PasswordReset');
const { sendOTPEmail } = require('../config/email');

const router = express.Router();

const otpRequestLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 3,
    message: {
        success: false,
        message: 'Too many OTP requests. Try again after 15 minutes.'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// STEP 1: REQUEST OTP
router.post('/request-otp', otpRequestLimiter, async (req, res) => {
    try {
        const email = (req.body.email || '').trim().toLowerCase();

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Please enter your registered email.'
            });
        }

        const user = await User.findOne({ email });

        // Do not reveal whether an account exists.
        if (!user) {
            return res.json({
                success: true,
                message: 'If an account exists, an OTP will be sent to its email.'
            });
        }

        await PasswordReset.deleteMany({ email });

        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = await bcrypt.hash(otp, 10);

        await PasswordReset.create({
            email,
            otpHash,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000)
        });

        await sendOTPEmail(email, otp);

        res.json({
            success: true,
            message: 'If an account exists, an OTP will be sent to its email.'
        });

    } catch (error) {
        console.error('OTP request error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Unable to send OTP. Please try again later.'
        });
    }
});


// STEP 2: VERIFY OTP
router.post('/verify-otp', async (req, res) => {
    try {
        const email = (req.body.email || '').trim().toLowerCase();
        const otp = String(req.body.otp || '').trim();

        if (!email || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: 'Enter a valid six-digit OTP.'
            });
        }

        const reset = await PasswordReset.findOne({ email });

        if (!reset || reset.expiresAt <= new Date() || reset.verified) {
            return res.status(400).json({
                success: false,
                message: 'OTP is invalid or expired. Request a new OTP.'
            });
        }

        if (reset.attempts >= 5) {
            await PasswordReset.deleteOne({ _id: reset._id });

            return res.status(429).json({
                success: false,
                message: 'Too many attempts. Request a new OTP.'
            });
        }

        reset.attempts += 1;

        const isValid = await bcrypt.compare(otp, reset.otpHash);

        if (!isValid) {
            await reset.save();

            return res.status(400).json({
                success: false,
                message: 'Incorrect OTP.'
            });
        }

        const resetToken = crypto.randomBytes(32).toString('hex');

        reset.verified = true;
        reset.resetTokenHash = crypto
            .createHash('sha256')
            .update(resetToken)
            .digest('hex');

        reset.resetTokenExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

        await reset.save();

        res.json({
            success: true,
            message: 'OTP verified successfully.',
            resetToken
        });

    } catch (error) {
        console.error('OTP verification error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Unable to verify OTP.'
        });
    }
});


// STEP 3: RESET PASSWORD
router.post('/reset-password', async (req, res) => {
    try {
        const email = (req.body.email || '').trim().toLowerCase();
        const resetToken = req.body.resetToken || '';
        const newPassword = req.body.newPassword || '';

        if (!email || !resetToken || newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Provide all details and a password of at least 8 characters.'
            });
        }

        const tokenHash = crypto
            .createHash('sha256')
            .update(resetToken)
            .digest('hex');

        const reset = await PasswordReset.findOne({
            email,
            verified: true,
            resetTokenHash: tokenHash,
            resetTokenExpiresAt: { $gt: new Date() }
        });

        if (!reset) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired reset session. Verify a new OTP.'
            });
        }

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: 'Password reset could not be completed.'
            });
        }

        // User model automatically hashes modified passwords.
        user.password = newPassword;
        await user.save();

        await PasswordReset.deleteMany({ email });

        res.json({
            success: true,
            message: 'Password reset successful. You can now log in.'
        });

    } catch (error) {
        console.error('Password reset error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Unable to reset password.'
        });
    }
});

module.exports = router;