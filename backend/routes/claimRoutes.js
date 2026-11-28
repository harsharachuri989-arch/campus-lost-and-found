const express = require('express');
const router = express.Router();

const Claim = require('../models/Claim');
const Item = require('../models/Item');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// SUBMIT A CLAIM
router.post('/', authMiddleware, async (req, res) => {
    try {
        const { itemId, claimDescription } = req.body;

        if (!itemId || !claimDescription) {
            return res.status(400).json({
                success: false,
                message: 'Item ID and claim description are required.'
            });
        }

        const item = await Item.findById(itemId);

        if (!item) {
            return res.status(404).json({
                success: false,
                message: 'Item not found.'
            });
        }

        if (item.type !== 'found' || item.status !== 'approved') {
            return res.status(400).json({
                success: false,
                message: 'This item is not available for claiming.'
            });
        }

        if (item.reportedBy.toString() === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You cannot claim an item you reported.'
            });
        }

        const existingClaim = await Claim.findOne({
            item: itemId,
            claimedBy: req.user._id,
            status: 'pending'
        });

        if (existingClaim) {
            return res.status(400).json({
                success: false,
                message: 'You already have a pending claim for this item.'
            });
        }

        const claim = await Claim.create({
            item: itemId,
            claimedBy: req.user._id,
            claimDescription
        });

        res.status(201).json({
            success: true,
            message: 'Claim submitted successfully.',
            claim
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADMIN: VIEW ALL CLAIMS
router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const claims = await Claim.find()
            .populate('item', 'itemName category location type status')
            .populate('claimedBy', 'name email')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: claims.length,
            claims
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADMIN: APPROVE OR REJECT A CLAIM
router.patch('/:claimId/status', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { status, adminRemark } = req.body;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Status must be approved or rejected.'
            });
        }

        const claim = await Claim.findById(req.params.claimId);

        if (!claim) {
            return res.status(404).json({
                success: false,
                message: 'Claim not found.'
            });
        }

        const isPending = claim.status === 'pending';
        const isApprovedBeingRejected =
            claim.status === 'approved' && status === 'rejected';

        if (!isPending && !isApprovedBeingRejected) {
            return res.status(400).json({
                success: false,
                message: 'This claim cannot be changed.'
            });
        }

        const item = await Item.findById(claim.item);

        if (!item) {
            return res.status(404).json({
                success: false,
                message: 'Item not found.'
            });
        }

        // REJECT AN APPROVED CLAIM BEFORE HANDOVER
        if (isApprovedBeingRejected) {
            claim.status = 'rejected';
            claim.adminRemark = adminRemark || '';
            await claim.save();

            // Make the item available again
            item.status = 'approved';
            await item.save();

            return res.status(200).json({
                success: true,
                message: 'Approved claim rejected successfully. Item is available again.',
                claim
            });
        }

        // HANDLE PENDING CLAIMS
        claim.status = status;
        claim.adminRemark = adminRemark || '';
        await claim.save();

        if (status === 'approved') {
            item.status = 'claimed';
            await item.save();

            // Automatically reject other pending claims for the same item
            await Claim.updateMany(
                {
                    item: item._id,
                    _id: { $ne: claim._id },
                    status: 'pending'
                },
                {
                    status: 'rejected',
                    adminRemark: 'Item was claimed by another student.'
                }
            );
        }

        res.status(200).json({
            success: true,
            message: `Claim ${status} successfully.`,
            claim
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADMIN: CONFIRM ITEM HANDOVER (MARK AS RECEIVED)
router.patch('/:claimId/handover', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const claim = await Claim.findById(req.params.claimId);

        if (!claim) {
            return res.status(404).json({
                success: false,
                message: 'Claim not found.'
            });
        }

        if (claim.status === 'received') {
            return res.status(400).json({
                success: false,
                message: 'This item has already been marked as received.'
            });
        }

        if (claim.status !== 'approved') {
            return res.status(400).json({
                success: false,
                message: 'Only approved claims can be marked as received.'
            });
        }

        const item = await Item.findById(claim.item);

        if (!item) {
            return res.status(404).json({
                success: false,
                message: 'Corresponding item not found.'
            });
        }

        const handoverDate = new Date();

        claim.status = 'received';
        claim.handoverDate = handoverDate;
        await claim.save();

        item.status = 'returned';
        await item.save();

        res.status(200).json({
            success: true,
            message: 'Item handover confirmed successfully. Item marked as returned.',
            claim,
            item
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;