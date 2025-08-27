const express = require('express');
const { pool } = require('../config/database');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Get all mobile numbers
router.get('/', async (req, res) => {
    try {
        const { page = 1, limit = 25, client_id } = req.query;
        
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Build WHERE clause based on filters
        let whereClause = '';
        let queryParams = [];
        
        if (client_id) {
            whereClause = 'WHERE mn.client_id = ? AND mn.status = "active"';
            queryParams.push(client_id);
        }

        // Count query with filters
        const [countRows] = await pool.execute(`
            SELECT COUNT(*) as total 
            FROM mobile_numbers mn
            JOIN clients c ON mn.client_id = c.id
            ${whereClause}
        `, queryParams);

        const [rows] = await pool.execute(`
            SELECT 
                mn.*,
                c.client_name,
                c.contact_person,
                p.plan_name,
                p.price as plan_price,
                p.validity_days,
                DATEDIFF(mn.plan_expiry_date, CURDATE()) as days_remaining,
                CASE 
                    WHEN mn.plan_expiry_date < CURDATE() THEN 'overdue'
                    WHEN DATEDIFF(mn.plan_expiry_date, CURDATE()) <= 15 THEN 'expiring_soon'
                    ELSE 'active'
                END as expiry_status
            FROM mobile_numbers mn
            JOIN clients c ON mn.client_id = c.id
            LEFT JOIN plans p ON mn.current_plan_id = p.id
            ${whereClause}
            ORDER BY mn.mobile_number ASC
            LIMIT ${limitNum} OFFSET ${offset}
        `, queryParams);

        res.json({
            success: true,
            data: {
                mobile_numbers: rows,
                pagination: {
                    current_page: pageNum,
                    total_pages: Math.ceil(countRows[0].total / limitNum),
                    total_records: countRows[0].total,
                    per_page: limitNum
                }
            }
        });

    } catch (error) {
        console.error('Get mobile numbers error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get mobile number by ID
router.get('/:id', auth, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT 
                mn.*,
                c.client_name,
                c.contact_person,
                c.email as client_email,
                p.plan_name,
                p.price as plan_price,
                p.validity_days,
                p.category as plan_category
            FROM mobile_numbers mn
            JOIN clients c ON mn.client_id = c.id
            LEFT JOIN plans p ON mn.current_plan_id = p.id
            WHERE mn.id = ?
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mobile number not found'
            });
        }

        // Get recent recharge history
        const [rechargeHistory] = await pool.execute(`
            SELECT 
                re.*,
                p.plan_name
            FROM recharge_entries re
            JOIN plans p ON re.plan_id = p.id
            WHERE re.mobile_number_id = ?
            ORDER BY re.recharge_date DESC
            LIMIT 5
        `, [req.params.id]);

        res.json({
            success: true,
            data: {
                mobile_number: rows[0],
                recharge_history: rechargeHistory
            }
        });

    } catch (error) {
        console.error('Get mobile number error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Create mobile number
router.post('/', async (req, res) => {
    try {
        const {
            mobile_number,
            client_id,
            operator,
            current_plan_id,
            plan_expiry_date,
            status,
            assigned_date
        } = req.body;

        if (!mobile_number || !client_id || !operator) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number, client ID, and operator are required'
            });
        }

        // Validate mobile number format
        if (!/^\d{10}$/.test(mobile_number)) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number must be 10 digits'
            });
        }

        // Check if client exists and is active
        const [clientRows] = await pool.execute(
            'SELECT status FROM clients WHERE id = ?',
            [client_id]
        );

        if (clientRows.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Client not found'
            });
        }

        // If assigning to inactive client, activate them
        if (clientRows[0].status === 'inactive') {
            await pool.execute(
                'UPDATE clients SET status = "active", updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [client_id]
            );
        }

        const [result] = await pool.execute(`
            INSERT INTO mobile_numbers 
            (mobile_number, client_id, operator, current_plan_id, plan_expiry_date, status, assigned_date)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            mobile_number,
            client_id,
            operator,
            current_plan_id,
            plan_expiry_date,
            status || 'active',
            assigned_date || new Date().toISOString().split('T')[0]
        ]);

        res.status(201).json({
            success: true,
            message: 'Mobile number created successfully',
            data: {
                mobile_number_id: result.insertId
            }
        });

    } catch (error) {
        console.error('Create mobile number error:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({
                success: false,
                message: 'Mobile number already exists'
            });
        }
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Update mobile number
router.put('/:id', async (req, res) => {
    try {
        const {
            mobile_number,
            client_id,
            operator,
            current_plan_id,
            plan_expiry_date,
            status
        } = req.body;

        if (!mobile_number || !client_id || !operator) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number, client ID, and operator are required'
            });
        }

        // Validate mobile number format
        if (!/^\d{10}$/.test(mobile_number)) {
            return res.status(400).json({
                success: false,
                message: 'Mobile number must be 10 digits'
            });
        }

        const [result] = await pool.execute(`
            UPDATE mobile_numbers 
            SET mobile_number = ?, client_id = ?, operator = ?, 
                current_plan_id = ?, plan_expiry_date = ?, status = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            mobile_number,
            client_id,
            operator,
            current_plan_id,
            plan_expiry_date,
            status,
            req.params.id
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mobile number not found'
            });
        }

        res.json({
            success: true,
            message: 'Mobile number updated successfully'
        });

    } catch (error) {
        console.error('Update mobile number error:', error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({
                success: false,
                message: 'Mobile number already exists'
            });
        }
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Delete mobile number
router.delete('/:id', async (req, res) => {
    try {
        // Check if mobile number has recharge history
        const [rechargeCheck] = await pool.execute(
            'SELECT COUNT(*) as count FROM recharge_entries WHERE mobile_number_id = ?',
            [req.params.id]
        );

        if (rechargeCheck[0].count > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete mobile number with recharge history'
            });
        }

        const [result] = await pool.execute(
            'DELETE FROM mobile_numbers WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mobile number not found'
            });
        }

        res.json({
            success: true,
            message: 'Mobile number deleted successfully'
        });

    } catch (error) {
        console.error('Delete mobile number error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Change plan for mobile number
router.post('/:id/change-plan', async (req, res) => {
    try {
        const { new_plan_id, start_date } = req.body;

        if (!new_plan_id || !start_date) {
            return res.status(400).json({
                success: false,
                message: 'New plan ID and start date are required'
            });
        }

        // Get mobile number details
        const [mobileRows] = await pool.execute(
            'SELECT * FROM mobile_numbers WHERE id = ? AND status = "active"',
            [req.params.id]
        );

        if (mobileRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Mobile number not found or inactive'
            });
        }

        // Get new plan details
        const [planRows] = await pool.execute(
            'SELECT * FROM plans WHERE id = ? AND status = "active"',
            [new_plan_id]
        );

        if (planRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Plan not found or inactive'
            });
        }

        const plan = planRows[0];
        
        // Calculate new expiry date
        const startDateTime = new Date(start_date);
        const expiryDate = new Date(startDateTime);
        expiryDate.setDate(expiryDate.getDate() + plan.validity_days);

        // Update mobile number with new plan
        await pool.execute(`
            UPDATE mobile_numbers 
            SET current_plan_id = ?, plan_expiry_date = ?, updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?
        `, [new_plan_id, expiryDate.toISOString().split('T')[0], req.params.id]);

        res.json({
            success: true,
            message: 'Plan changed successfully',
            data: {
                new_plan_name: plan.plan_name,
                new_expiry_date: expiryDate.toISOString().split('T')[0]
            }
        });

    } catch (error) {
        console.error('Change plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
