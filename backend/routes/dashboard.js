const express = require('express');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Get dashboard data (recharge reminders)
router.get('/reminders', auth, async (req, res) => {
    try {
        const { days = 15 } = req.query;
        
        // Get mobile numbers expiring in next X days
        const [rows] = await pool.execute(`
            SELECT 
                mn.id,
                mn.mobile_number,
                mn.plan_expiry_date,
                mn.status,
                c.client_name,
                c.contact_person,
                c.id as client_id,
                p.plan_name,
                p.price,
                p.validity_days,
                DATEDIFF(mn.plan_expiry_date, CURDATE()) as days_remaining
            FROM mobile_numbers mn
            JOIN clients c ON mn.client_id = c.id
            LEFT JOIN plans p ON mn.current_plan_id = p.id
            WHERE 
                mn.status = 'active' 
                AND c.status = 'active'
                AND mn.plan_expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)
            ORDER BY mn.plan_expiry_date ASC, c.client_name ASC
        `, [days]);

        // Get summary statistics
        const [statsRows] = await pool.execute(`
            SELECT 
                COUNT(CASE WHEN mn.plan_expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as expiring_7_days,
                COUNT(CASE WHEN mn.plan_expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 15 DAY) THEN 1 END) as expiring_15_days,
                COUNT(CASE WHEN mn.plan_expiry_date < CURDATE() AND mn.status = 'overdue' THEN 1 END) as overdue_count,
                COUNT(CASE WHEN mn.status = 'active' THEN 1 END) as active_count
            FROM mobile_numbers mn
            JOIN clients c ON mn.client_id = c.id
            WHERE c.status = 'active'
        `);

        res.json({
            success: true,
            data: {
                reminders: rows,
                statistics: statsRows[0]
            }
        });

    } catch (error) {
        console.error('Dashboard reminders error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get quick stats for dashboard
router.get('/stats', auth, async (req, res) => {
    try {
        const [statsRows] = await pool.execute(`
            SELECT 
                (SELECT COUNT(*) FROM clients WHERE status = 'active') as total_clients,
                (SELECT COUNT(*) FROM mobile_numbers mn JOIN clients c ON mn.client_id = c.id WHERE mn.status = 'active' AND c.status = 'active') as total_active_numbers,
                (SELECT COUNT(*) FROM plans WHERE status = 'active') as total_plans,
                (SELECT COUNT(*) FROM recharge_entries WHERE DATE(created_at) = CURDATE()) as today_recharges,
                (SELECT COALESCE(SUM(total_amount), 0) FROM recharge_entries WHERE MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())) as monthly_revenue
        `);

        res.json({
            success: true,
            data: statsRows[0]
        });

    } catch (error) {
        console.error('Dashboard stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Quick recharge (same plan)
router.post('/quick-recharge', auth, async (req, res) => {
    try {
        const { mobile_number_id, recharge_date } = req.body;

        if (!mobile_number_id || !recharge_date) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number ID and recharge date are required'
            });
        }

        // Get mobile number details with current plan
        const [mobileRows] = await pool.execute(`
            SELECT mn.*, p.price, p.validity_days, c.id as client_id
            FROM mobile_numbers mn
            JOIN plans p ON mn.current_plan_id = p.id
            JOIN clients c ON mn.client_id = c.id
            WHERE mn.id = ? AND mn.status = 'active' AND c.status = 'active'
        `, [mobile_number_id]);

        if (mobileRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mobile number not found or inactive'
            });
        }

        const mobile = mobileRows[0];
        
        // Calculate new expiry date
        const rechargeDateTime = new Date(recharge_date);
        const expiryDate = new Date(rechargeDateTime);
        expiryDate.setDate(expiryDate.getDate() + mobile.validity_days);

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

        // Calculate billing amounts
        const baseCharges = parseFloat(mobile.price);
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
                (mobile_number_id, plan_id, recharge_date, expiry_date, amount, base_charges, cess_amount, cgst_amount, sgst_amount, total_amount, billing_days, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                mobile_number_id,
                mobile.current_plan_id,
                recharge_date,
                expiryDate.toISOString().split('T')[0],
                mobile.price,
                baseCharges,
                cessAmount,
                cgstAmount,
                sgstAmount,
                totalAmount,
                mobile.validity_days,
                req.user.id
            ]);

            // Update mobile number expiry date
            await connection.execute(`
                UPDATE mobile_numbers 
                SET plan_expiry_date = ?, updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?
            `, [expiryDate.toISOString().split('T')[0], mobile_number_id]);

            await connection.commit();
            connection.release();

            res.json({
                success: true,
                message: 'Quick recharge completed successfully',
                data: {
                    recharge_id: rechargeResult.insertId,
                    new_expiry_date: expiryDate.toISOString().split('T')[0],
                    total_amount: totalAmount
                }
            });

        } catch (error) {
            await connection.rollback();
            connection.release();
            throw error;
        }

    } catch (error) {
        console.error('Quick recharge error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
