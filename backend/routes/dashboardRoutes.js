const express = require('express');
const router = express.Router();

const Item = require('../models/Item');
const Claim = require('../models/Claim');
const authMiddleware = require('../middleware/authMiddleware');

// STUDENT DASHBOARD
router.get('/', authMiddleware, async (req, res) => {
    try {
        // Get items reported by the logged-in student
        const reportedItems = await Item.find({
            reportedBy: req.user._id
        }).sort({ createdAt: -1 });

        // Get claims submitted by the logged-in student
        const myClaims = await Claim.find({
            claimedBy: req.user._id
        })
            .populate('item', 'itemName category location type status')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            dashboard: {
                totalReportedItems: reportedItems.length,
                totalClaims: myClaims.length,
                reportedItems,
                myClaims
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