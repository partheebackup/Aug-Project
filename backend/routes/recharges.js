const express = require('express');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get all recharge entries
router.get('/', auth, async (req, res) => {
    try {
        const { page = 1, limit = 25 } = req.query;
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Simple query without complex filtering for now
        const [countRows] = await pool.execute(`
            SELECT COUNT(*) as total 
            FROM recharge_entries re
            JOIN mobile_numbers mn ON re.mobile_number_id = mn.id
            JOIN clients c ON mn.client_id = c.id
        `, []);

        // Get recharge entries
        const [rows] = await pool.execute(`
            SELECT 
                re.*,
                mn.mobile_number,
                c.client_name,
                p.plan_name,
                u.username as created_by_user
            FROM recharge_entries re
            JOIN mobile_numbers mn ON re.mobile_number_id = mn.id
            JOIN clients c ON mn.client_id = c.id
            JOIN plans p ON re.plan_id = p.id
            LEFT JOIN users u ON re.created_by = u.id
            ORDER BY re.recharge_date DESC
            LIMIT ${limitNum} OFFSET ${offset}
        `);

        res.json({
            success: true,
            data: {
                recharges: rows,
                pagination: {
                    current_page: parseInt(page),
                    total_pages: Math.ceil(countRows[0].total / limit),
                    total_records: countRows[0].total,
                    per_page: parseInt(limit)
                }
            }
        });

    } catch (error) {
        console.error('Get recharges error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Create recharge entry
router.post('/', auth, async (req, res) => {
    try {
        const {
            mobile_number_id,
            plan_id,
            recharge_date,
            billing_days,
            notes
        } = req.body;

        if (!mobile_number_id || !plan_id || !recharge_date) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number ID, plan ID, and recharge date are required'
            });
        }

        // Get mobile number and plan details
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

        const [planRows] = await pool.execute(
            'SELECT * FROM plans WHERE id = ? AND status = "active"',
            [plan_id]
        );

        if (planRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Plan not found or inactive'
            });
        }

        const plan = planRows[0];
        const actualBillingDays = billing_days || plan.validity_days;
        
        // Calculate expiry date
        const rechargeDateTime = new Date(recharge_date);
        const expiryDate = new Date(rechargeDateTime);
        expiryDate.setDate(expiryDate.getDate() + actualBillingDays);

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

        // Calculate billing amounts based on the formula from specs
        const baseCharges = (parseFloat(plan.price) / (1.18 * plan.validity_days)) * actualBillingDays;
        const cessAmount = baseCharges * 0.18;
        const billingAmount = baseCharges + cessAmount;
        const cgstAmount = billingAmount * (cgstRate / 100);
        const sgstAmount = billingAmount * (sgstRate / 100);
        const totalAmount = billingAmount + cgstAmount + sgstAmount;

        // Start transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();

        try {
            // Insert recharge entry
            const [rechargeResult] = await connection.execute(`
                INSERT INTO recharge_entries 
                (mobile_number_id, plan_id, recharge_date, expiry_date, amount, base_charges, cess_amount, cgst_amount, sgst_amount, total_amount, billing_days, notes, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                mobile_number_id,
                plan_id,
                recharge_date,
                expiryDate.toISOString().split('T')[0],
                plan.price,
                baseCharges,
                cessAmount,
                cgstAmount,
                sgstAmount,
                totalAmount,
                actualBillingDays,
                notes,
                req.user.id
            ]);

            // Update mobile number plan and expiry date
            await connection.execute(`
                UPDATE mobile_numbers 
                SET current_plan_id = ?, plan_expiry_date = ?, updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?
            `, [plan_id, expiryDate.toISOString().split('T')[0], mobile_number_id]);

            await connection.commit();
            connection.release();

            res.status(201).json({
                success: true,
                message: 'Recharge entry created successfully',
                data: {
                    recharge_id: rechargeResult.insertId,
                    total_amount: totalAmount,
                    expiry_date: expiryDate.toISOString().split('T')[0]
                }
            });

        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }

    } catch (error) {
        console.error('Create recharge error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
