const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const Item = require('../models/Item');
const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');

// CREATE UPLOAD FOLDER AUTOMATICALLY
const uploadDirectory = path.join(__dirname, '../../public/uploads');

fs.mkdirSync(uploadDirectory, { recursive: true });

// MULTER STORAGE SETTINGS
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/webp': '.webp'
        }[file.mimetype];

        cb(null, crypto.randomUUID() + extension);
    }
});

// ACCEPT ONLY JPG, PNG AND WEBP
const upload = multer({
    storage: storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'image/jpeg',
            'image/png',
            'image/webp'
        ];

        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only JPG, PNG and WEBP images are allowed.'));
        }
    }
});

// HANDLE IMAGE UPLOAD ERRORS
const handleImageUpload = (req, res, next) => {
    upload.single('image')(req, res, (error) => {
        if (error) {
            return res.status(400).json({
                success: false,
                message: error.code === 'LIMIT_FILE_SIZE'
                    ? 'Image size must be less than 5 MB.'
                    : error.message
            });
        }

        next();
    });
};

// GET ALL ITEMS WITH SEARCH AND FILTERS
router.get('/', async (req, res) => {
    try {
        const { search, category, type, location } = req.query;

        let filter = {};

        if (search) {
            filter.$or = [
                { itemName: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        if (category) {
            filter.category = category;
        }

        if (type) {
            filter.type = type;
        }

        if (location) {
            filter.location = {
                $regex: location,
                $options: 'i'
            };
        }

        // PUBLIC USERS CAN ONLY SEE APPROVED ITEMS
        filter.status = 'approved';

        const items = await Item.find(filter)
         .populate('reportedBy', 'name email')
         .sort({ createdAt: -1 });
        res.status(200).json({
            success: true,
            count: items.length,
            items
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// REPORT A LOST OR FOUND ITEM WITH OPTIONAL IMAGE
router.post('/', authMiddleware, handleImageUpload, async (req, res) => {
    try {
        const {
            itemName,
            category,
            description,
            location,
            date,
            type
        } = req.body;

        if (!itemName || !category || !description ||
            !location || !date || !type) {

            return res.status(400).json({
                success: false,
                message: 'Please fill all required fields.'
            });
        }

        if (!['lost', 'found'].includes(type)) {
            return res.status(400).json({
                success: false,
                message: 'Type must be lost or found.'
            });
        }

        const itemDate = new Date(date);

        if (Number.isNaN(itemDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: 'Please enter a valid date.'
            });
        }

        const imagePath = req.file
            ? `/uploads/${req.file.filename}`
            : '';

        const item = await Item.create({
            itemName,
            category,
            description,
            location,
            date: itemDate,
            type,
            image: imagePath,
            reportedBy: req.user._id
        });

        res.status(201).json({
            success: true,
            message: 'Item report submitted successfully.',
            item
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADMIN: VIEW ALL ITEM REPORTS
router.get('/admin/all', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const items = await Item.find()
            .populate('reportedBy', 'name email registrationNumber')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: items.length,
            items
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// ADMIN: VIEW PENDING ITEM REPORTS
router.get('/admin/pending', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const items = await Item.find({ status: 'pending' })
            .populate('reportedBy', 'name email registrationNumber')
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: items.length,
            items
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// ADMIN: APPROVE OR REJECT AN ITEM
router.patch('/:itemId/status', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { status } = req.body;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Status must be approved or rejected.'
            });
        }

        const item = await Item.findById(req.params.itemId);

        if (!item) {
            return res.status(404).json({
                success: false,
                message: 'Item not found.'
            });
        }

        if (item.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'This item has already been reviewed.'
            });
        }

        item.status = status;
        await item.save();

        res.status(200).json({
            success: true,
            message: `Item ${status} successfully.`,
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