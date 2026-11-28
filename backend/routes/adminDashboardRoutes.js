const express = require('express');
const router = express.Router();

const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');

const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// ADMIN DASHBOARD STATISTICS
router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const totalStudents = await User.countDocuments({
            role: 'student'
        });

        const totalItems = await Item.countDocuments();

        const totalLostItems = await Item.countDocuments({
            type: 'lost'
        });

        const totalFoundItems = await Item.countDocuments({
            type: 'found'
        });

        const pendingClaims = await Claim.countDocuments({
            status: 'pending'
        });

        const approvedClaims = await Claim.countDocuments({
            status: { $in: ['approved', 'received'] }
        });

        const rejectedClaims = await Claim.countDocuments({
            status: 'rejected'
        });

        res.status(200).json({
            success: true,
            statistics: {
                totalStudents,
                totalItems,
                totalLostItems,
                totalFoundItems,
                pendingClaims,
                approvedClaims,
                rejectedClaims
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