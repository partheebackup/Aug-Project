const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { pool } = require('../config/database');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        const uploadDir = path.join(__dirname, '../uploads/settings');
        try {
            await fs.mkdir(uploadDir, { recursive: true });
            cb(null, uploadDir);
        } catch (error) {
            cb(error);
        }
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 262144 // 250KB
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = (process.env.ALLOWED_FILE_TYPES || 'png,jpg,jpeg').split(',');
        const fileExt = path.extname(file.originalname).toLowerCase().slice(1);
        
        if (allowedTypes.includes(fileExt)) {
            cb(null, true);
        } else {
            cb(new Error(`Only ${allowedTypes.join(', ')} files are allowed`));
        }
    }
});

// Get all settings
router.get('/', auth, async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT setting_key, setting_value, setting_type, description FROM settings ORDER BY setting_key'
        );

        // Convert array to object for easier frontend consumption
        const settings = {};
        rows.forEach(row => {
            settings[row.setting_key] = {
                value: row.setting_value,
                type: row.setting_type,
                description: row.description
            };
        });

        res.json({
            success: true,
            data: {
                settings: settings
            }
        });

    } catch (error) {
        console.error('Get settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Update settings
router.put('/', auth, adminAuth, async (req, res) => {
    try {
        const { settings } = req.body;

        if (!settings || typeof settings !== 'object') {
            return res.status(400).json({
                success: false,
                message: 'Settings object is required'
            });
        }

        // Start transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            for (const [key, value] of Object.entries(settings)) {
                await connection.execute(
                    'UPDATE settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?',
                    [value, key]
                );
            }

            await connection.commit();
            connection.release();

            res.json({
                success: true,
                message: 'Settings updated successfully'
            });

        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }

    } catch (error) {
        console.error('Update settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Upload file (logo, signature, stamp)
router.post('/upload/:type', auth, adminAuth, upload.single('file'), async (req, res) => {
    try {
        const { type } = req.params;
        const validTypes = ['logo', 'signature', 'stamp'];
        
        if (!validTypes.includes(type)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid file type. Must be logo, signature, or stamp'
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        const fileName = req.file.filename;
        const filePath = `/uploads/settings/${fileName}`;
        const settingKey = `${type}_path`;

        // Get old file path to delete it
        const [oldFileRows] = await pool.execute(
            'SELECT setting_value FROM settings WHERE setting_key = ?',
            [settingKey]
        );

        // Update setting with new file path
        await pool.execute(
            'UPDATE settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?',
            [filePath, settingKey]
        );

        // Delete old file if it exists
        if (oldFileRows.length > 0 && oldFileRows[0].setting_value) {
            const oldFilePath = path.join(__dirname, '..', oldFileRows[0].setting_value);
            try {
                await fs.unlink(oldFilePath);
            } catch (error) {
                console.log('Could not delete old file:', error.message);
            }
        }

        res.json({
            success: true,
            message: `${type.charAt(0).toUpperCase() + type.slice(1)} uploaded successfully`,
            data: {
                file_path: filePath,
                file_name: fileName
            }
        });

    } catch (error) {
        console.error('File upload error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Server error'
        });
    }
});

// Delete uploaded file
router.delete('/upload/:type', auth, adminAuth, async (req, res) => {
    try {
        const { type } = req.params;
        const validTypes = ['logo', 'signature', 'stamp'];
        
        if (!validTypes.includes(type)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid file type'
            });
        }

        const settingKey = `${type}_path`;

        // Get current file path
        const [rows] = await pool.execute(
            'SELECT setting_value FROM settings WHERE setting_key = ?',
            [settingKey]
        );

        if (rows.length > 0 && rows[0].setting_value) {
            const filePath = path.join(__dirname, '..', rows[0].setting_value);
            
            // Delete file
            try {
                await fs.unlink(filePath);
            } catch (error) {
                console.log('Could not delete file:', error.message);
            }

            // Clear setting value
            await pool.execute(
                'UPDATE settings SET setting_value = "", updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?',
                [settingKey]
            );
        }

        res.json({
            success: true,
            message: `${type.charAt(0).toUpperCase() + type.slice(1)} deleted successfully`
        });

    } catch (error) {
        console.error('Delete file error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Test email configuration
router.post('/test-email', auth, adminAuth, async (req, res) => {
    try {
        const { test_email } = req.body;

        if (!test_email) {
            return res.status(400).json({
                success: false,
                message: 'Test email address is required'
            });
        }

        // Get email settings
        const [emailSettings] = await pool.execute(`
            SELECT setting_key, setting_value 
            FROM settings 
            WHERE setting_key IN ('company_name', 'company_email')
        `);

        let companyName = 'Akchayaa Agencies';
        let companyEmail = process.env.EMAIL_FROM;
        
        emailSettings.forEach(setting => {
            if (setting.setting_key === 'company_name') companyName = setting.setting_value;
            if (setting.setting_key === 'company_email') companyEmail = setting.setting_value;
        });

        // Here you would normally send an actual email using nodemailer
        // For now, we'll simulate it
        const nodemailer = require('nodemailer');

        const transporter = nodemailer.createTransporter({
            host: process.env.EMAIL_HOST,
            port: process.env.EMAIL_PORT,
            secure: false,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        await transporter.sendMail({
            from: `"${companyName}" <${companyEmail}>`,
            to: test_email,
            subject: 'Test Email - Mobile Recharge System',
            html: `
                <h2>Email Configuration Test</h2>
                <p>This is a test email from your Mobile Recharge Management System.</p>
                <p>If you received this email, your email configuration is working correctly.</p>
                <br>
                <p>Best regards,<br>${companyName}</p>
            `
        });

        res.json({
            success: true,
            message: 'Test email sent successfully'
        });

    } catch (error) {
        console.error('Test email error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send test email: ' + error.message
        });
    }
});

module.exports = router;
