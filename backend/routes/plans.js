const express = require('express');
const { pool } = require('../config/database');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Get all plans
router.get('/', async (req, res) => {
    try {
        const { page = 1, limit = 25 } = req.query;
        
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Simple query without complex filtering for now
        const [countRows] = await pool.execute(
            'SELECT COUNT(*) as total FROM plans',
            []
        );

        const [rows] = await pool.execute(`
            SELECT * FROM plans 
            ORDER BY plan_name ASC
            LIMIT ${limitNum} OFFSET ${offset}
        `);

        res.json({
            success: true,
            data: {
                plans: rows,
                pagination: {
                    current_page: pageNum,
                    total_pages: Math.ceil(countRows[0].total / limitNum),
                    total_records: countRows[0].total,
                    per_page: limitNum
                }
            }
        });

    } catch (error) {
        console.error('Get plans error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get plan by ID
router.get('/:id', auth, async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM plans WHERE id = ?',
            [req.params.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Plan not found'
            });
        }

        res.json({
            success: true,
            data: {
                plan: rows[0]
            }
        });

    } catch (error) {
        console.error('Get plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Create plan
router.post('/', async (req, res) => {
    try {
        const {
            plan_name,
            operator,
            category,
            price,
            validity_days,
            data_limit,
            talk_time,
            sms_count,
            description,
            status
        } = req.body;

        if (!plan_name || !operator || !price) {
            return res.status(400).json({
                success: false,
                message: 'Plan name, operator, and price are required'
            });
        }

        const [result] = await pool.execute(`
            INSERT INTO plans 
            (plan_name, operator, category, price, validity_days, data_limit, talk_time, sms_count, description, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            plan_name,
            operator,
            category || 'Base Plan',
            price,
            validity_days || null,
            data_limit || null,
            talk_time && talk_time !== '' ? parseFloat(talk_time) : null,
            sms_count && sms_count !== '' ? parseInt(sms_count) : null,
            description || null,
            status || 'active'
        ]);

        res.status(201).json({
            success: true,
            message: 'Plan created successfully',
            data: {
                plan_id: result.insertId
            }
        });

    } catch (error) {
        console.error('Create plan error:', error);
        console.error('Request body:', req.body);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Update plan
router.put('/:id', async (req, res) => {
    try {
        const {
            plan_name,
            operator,
            category,
            price,
            validity_days,
            data_limit,
            talk_time,
            sms_count,
            description,
            status
        } = req.body;

        if (!plan_name || !operator || !price) {
            return res.status(400).json({
                success: false,
                message: 'Plan name, operator, and price are required'
            });
        }

        const [result] = await pool.execute(`
            UPDATE plans 
            SET plan_name = ?, operator = ?, category = ?, price = ?, validity_days = ?, 
                data_limit = ?, talk_time = ?, sms_count = ?, description = ?, status = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            plan_name,
            operator,
            category,
            price,
            validity_days || null,
            data_limit || null,
            talk_time && talk_time !== '' ? parseFloat(talk_time) : null,
            sms_count && sms_count !== '' ? parseInt(sms_count) : null,
            description || null,
            status,
            req.params.id
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Plan not found'
            });
        }

        res.json({
            success: true,
            message: 'Plan updated successfully'
        });

    } catch (error) {
        console.error('Update plan error:', error);
        console.error('Request body:', req.body);
        console.error('Plan ID:', req.params.id);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Delete plan
router.delete('/:id', async (req, res) => {
    try {
        // Check if plan is being used
        const [usageCheck] = await pool.execute(
            'SELECT COUNT(*) as count FROM mobile_numbers WHERE current_plan_id = ?',
            [req.params.id]
        );

        if (usageCheck[0].count > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete plan that is currently assigned to mobile numbers'
            });
        }

        const [result] = await pool.execute(
            'DELETE FROM plans WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Plan not found'
            });
        }

        res.json({
            success: true,
            message: 'Plan deleted successfully'
        });

    } catch (error) {
        console.error('Delete plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get active plans for dropdown
router.get('/active/dropdown', auth, async (req, res) => {
    try {
        const { category } = req.query;
        
        let whereClause = 'status = "active"';
        let params = [];
        
        if (category && category !== 'all') {
            whereClause += ' AND category = ?';
            params.push(category);
        }

        const [rows] = await pool.execute(`
            SELECT id, plan_name, operator, category, price, validity_days 
            FROM plans 
            WHERE ${whereClause}
            ORDER BY category, plan_name
        `, params);

        res.json({
            success: true,
            data: {
                plans: rows
            }
        });

    } catch (error) {
        console.error('Get active plans error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
