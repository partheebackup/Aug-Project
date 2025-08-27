const express = require('express');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get all addon recharges
router.get('/', async (req, res) => {
    try {
        const { page = 1, limit = 25 } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Simple query without complex filtering for now
        const [countRows] = await pool.execute(`
            SELECT COUNT(*) as total 
            FROM addon_recharges ar
            JOIN mobile_numbers mn ON ar.mobile_number_id = mn.id
            JOIN clients c ON mn.client_id = c.id
        `, []);

        // Get addon recharges
        const [rows] = await pool.execute(`
            SELECT 
                ar.*,
                mn.mobile_number,
                c.client_name,
                p.plan_name as addon_name,
                p.price as addon_price,
                u.username as created_by_user
            FROM addon_recharges ar
            JOIN mobile_numbers mn ON ar.mobile_number_id = mn.id
            JOIN clients c ON mn.client_id = c.id
            JOIN plans p ON ar.addon_plan_id = p.id
            LEFT JOIN users u ON ar.created_by = u.id
            ORDER BY ar.recharge_date DESC
            LIMIT ${limitNum} OFFSET ${offset}
        `);

        res.json({
            success: true,
            data: {
                addon_recharges: rows,
                pagination: {
                    current_page: parseInt(page),
                    total_pages: Math.ceil(countRows[0].total / limit),
                    total_records: countRows[0].total,
                    per_page: parseInt(limit)
                }
            }
        });

    } catch (error) {
        console.error('Get addon recharges error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Create addon recharge
router.post('/', async (req, res) => {
    try {
        const {
            mobile_number_id,
            addon_plan_id,
            recharge_date,
            notes
        } = req.body;

        if (!mobile_number_id || !addon_plan_id || !recharge_date) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number ID, addon plan ID, and recharge date are required'
            });
        }

        // Verify mobile number exists and is active
        const [mobileRows] = await pool.execute(`
            SELECT mn.*, c.status as client_status 
            FROM mobile_numbers mn
            JOIN clients c ON mn.client_id = c.id
            WHERE mn.id = ? AND mn.status = 'active' AND c.status = 'active'
        `, [mobile_number_id]);

        if (mobileRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mobile number not found or inactive'
            });
        }

        // Verify addon plan exists and is active add-on
        const [planRows] = await pool.execute(
            'SELECT * FROM plans WHERE id = ? AND category = "Add-on" AND status = "active"',
            [addon_plan_id]
        );

        if (planRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Add-on plan not found or inactive'
            });
        }

        const addonPlan = planRows[0];

        // Get tax rates from settings
        const [taxSettings] = await pool.execute(`
            SELECT setting_key, setting_value 
            FROM settings 
            WHERE setting_key IN ('cgst_rate', 'sgst_rate')
        `);
        
        let cgstRate = 9, sgstRate = 9;
        taxSettings.forEach(setting => {
            if (setting.setting_key === 'cgst_rate') cgstRate = parseFloat(setting.setting_value);
            if (setting.setting_key === 'sgst_rate') sgstRate = parseFloat(setting.setting_value);
        });

        // Calculate tax amounts for addon (addons are one-time charges)
        const addonAmount = parseFloat(addonPlan.price);
        const cgstAmount = addonAmount * (cgstRate / 100);
        const sgstAmount = addonAmount * (sgstRate / 100);
        const totalAmount = addonAmount + cgstAmount + sgstAmount;

        // Insert addon recharge
        const [result] = await pool.execute(`
            INSERT INTO addon_recharges 
            (mobile_number_id, addon_plan_id, recharge_date, amount, cgst_amount, sgst_amount, total_amount, notes, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            mobile_number_id,
            addon_plan_id,
            recharge_date,
            addonAmount,
            cgstAmount,
            sgstAmount,
            totalAmount,
            notes,
            req.user?.id || 1
        ]);

        res.status(201).json({
            success: true,
            message: 'Add-on recharge created successfully',
            data: {
                addon_recharge_id: result.insertId,
                total_amount: totalAmount
            }
        });

    } catch (error) {
        console.error('Create addon recharge error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get mobile numbers by client for addon recharge
router.get('/mobile-numbers/:client_id', auth, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT 
                mn.id,
                mn.mobile_number,
                mn.status,
                p.plan_name as current_plan
            FROM mobile_numbers mn
            LEFT JOIN plans p ON mn.current_plan_id = p.id
            WHERE mn.client_id = ? AND mn.status = 'active'
            ORDER BY mn.mobile_number
        `, [req.params.client_id]);

        res.json({
            success: true,
            data: {
                mobile_numbers: rows
            }
        });

    } catch (error) {
        console.error('Get mobile numbers by client error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
