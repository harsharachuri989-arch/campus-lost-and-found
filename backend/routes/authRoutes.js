const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');

const User = require('../models/User');

// Basic rate limiting for registration endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 30, // 30 requests per 15 minutes
    message: {
        success: false,
        message: 'Too many authentication attempts. Please try again after 15 minutes.'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// Dedicated rate limiting for login endpoints: 10 attempts per IP per 15 minutes
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 login attempts per 15 minutes
    message: {
        success: false,
        message: 'Too many authentication attempts. Please try again after 15 minutes.'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// STUDENT REGISTRATION
router.post('/register', authLimiter, async (req, res) => {
    try {
        const {
            firstName,
            lastName,
            registrationNumber,
            email,
            password
        } = req.body;

        if (!firstName || !lastName || !registrationNumber || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please fill all required fields'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password must contain at least 6 characters'
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const cleanRegistrationNumber = registrationNumber.trim().toUpperCase();

        const existingUser = await User.findOne({
            $or: [
                { email: cleanEmail },
                { registrationNumber: cleanRegistrationNumber }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Email or Registration Number already registered'
            });
        }

        const user = await User.create({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            name: `${firstName.trim()} ${lastName.trim()}`,
            registrationNumber: cleanRegistrationNumber,
            email: cleanEmail,
            password,
            role: 'student'
        });

        res.status(201).json({
            success: true,
            message: 'Student registration successful',
            userId: user._id
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// ADMIN REGISTRATION (Restricted to authorized administrators only)
router.post('/admin-register', authLimiter, async (req, res) => {
    try {
        let isAuthorized = false;

        // Verify active administrator session if Bearer token is provided
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const token = authHeader.split(' ')[1];
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const requestingUser = await User.findById(decoded.id);
                if (requestingUser && requestingUser.role === 'admin') {
                    isAuthorized = true;
                }
            } catch (err) {
                // Invalid or expired token; fall through to setup key check
            }
        }

        // Verify master admin setup key
        const setupKey = req.headers['x-admin-setup-key'];
        if (!isAuthorized && process.env.ADMIN_SETUP_KEY && setupKey === process.env.ADMIN_SETUP_KEY) {
            isAuthorized = true;
        }

        if (!isAuthorized) {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Only an authorized administrator can register admin accounts.'
            });
        }

        const {
            firstName,
            lastName,
            registrationNumber,
            email,
            password
        } = req.body;

        if (!firstName || !lastName || !registrationNumber || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please fill all required fields'
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Admin password must contain at least 8 characters'
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const cleanRegistrationNumber = registrationNumber.trim().toUpperCase();

        const existingUser = await User.findOne({
            $or: [
                { email: cleanEmail },
                { registrationNumber: cleanRegistrationNumber }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Email or Staff ID already registered'
            });
        }

        const admin = await User.create({
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            name: `${firstName.trim()} ${lastName.trim()}`,
            registrationNumber: cleanRegistrationNumber,
            email: cleanEmail,
            password,
            role: 'admin'
        });

        res.status(201).json({
            success: true,
            message: 'Admin account created successfully',
            adminId: admin._id
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// LOGIN
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const { identifier, email, password } = req.body;
        const loginId = (identifier || email || '').trim();

        if (!loginId || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please enter your email or Registration Number and password'
            });
        }

        const user = await User.findOne({
            $or: [
                { email: loginId.toLowerCase() },
                { registrationNumber: loginId.toUpperCase() }
            ]
        });

        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email/Registration Number or password'
            });
        }

        if (user.role !== 'student') {
           return res.status(403).json({
            success: false,
            message: 'Please use the Admin Login page.'
          });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                firstName: user.firstName,
                lastName: user.lastName,
                registrationNumber: user.registrationNumber,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADMIN LOGIN
router.post('/admin-login', loginLimiter, async (req, res) => {
    try {
        const { identifier, password } = req.body;
        const loginId = (identifier || '').trim();

        if (!loginId || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please enter your admin email or Staff ID and password'
            });
        }

        const admin = await User.findOne({
            $or: [
                { email: loginId.toLowerCase() },
                { registrationNumber: loginId.toUpperCase() }
            ]
        });

        if (!admin || !(await admin.comparePassword(password))) {
            return res.status(401).json({
                success: false,
                message: 'Invalid admin credentials'
            });
        }

        if (admin.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'This account is not an administrator.'
            });
        }

        const token = jwt.sign(
            { id: admin._id, role: admin.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            success: true,
            message: 'Admin login successful',
            token,
            user: {
                id: admin._id,
                name: admin.name,
                firstName: admin.firstName,
                lastName: admin.lastName,
                registrationNumber: admin.registrationNumber,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;