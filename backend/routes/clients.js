const express = require('express');
const { pool } = require('../config/database');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Helper function to calculate next billing month
function calculateNextBillingMonth(billingCycle) {
    const now = new Date();
    const currentMonth = now.getMonth(); // 0-11
    const currentYear = now.getFullYear();
    
    let nextBillingMonth;
    
    switch (billingCycle) {
        case 'monthly':
            // Next month
            nextBillingMonth = new Date(currentYear, currentMonth + 1, 1);
            break;
        case 'quarterly':
            // Next quarter (every 3 months)
            const currentQuarter = Math.floor(currentMonth / 3);
            const nextQuarterMonth = (currentQuarter + 1) * 3;
            if (nextQuarterMonth >= 12) {
                nextBillingMonth = new Date(currentYear + 1, 0, 1); // January next year
            } else {
                nextBillingMonth = new Date(currentYear, nextQuarterMonth, 1);
            }
            break;
        case 'half-yearly':
            // Next half year (every 6 months)
            const currentHalf = Math.floor(currentMonth / 6);
            const nextHalfMonth = (currentHalf + 1) * 6;
            if (nextHalfMonth >= 12) {
                nextBillingMonth = new Date(currentYear + 1, 0, 1); // January next year
            } else {
                nextBillingMonth = new Date(currentYear, nextHalfMonth, 1);
            }
            break;
        case 'yearly':
            // Next year, same month
            nextBillingMonth = new Date(currentYear + 1, currentMonth, 1);
            break;
        default:
            // Default to monthly
            nextBillingMonth = new Date(currentYear, currentMonth + 1, 1);
    }
    
    return nextBillingMonth.toISOString().split('T')[0]; // Return YYYY-MM-DD format
}

// Get all clients
router.get('/', async (req, res) => {
    try {
        const { status, search, page = 1, limit = 25 } = req.query;
        
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Build WHERE clause to filter active clients
        let whereConditions = [];
        let queryParams = [];

        // Always filter for active clients unless explicitly requested otherwise
        if (!status || status === 'active') {
            whereConditions.push('c.status = ?');
            queryParams.push('active');
        } else if (status && status !== 'all') {
            whereConditions.push('c.status = ?');
            queryParams.push(status);
        }

        if (search) {
            whereConditions.push('(c.client_name LIKE ? OR c.contact_person LIKE ? OR c.email LIKE ?)');
            queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        const whereClause = whereConditions.length > 0 
            ? 'WHERE ' + whereConditions.join(' AND ') 
            : '';

        // Count query with same filters
        const [countRows] = await pool.execute(
            `SELECT COUNT(*) as total FROM clients c ${whereClause}`,
            queryParams
        );

        const [rows] = await pool.execute(`
            SELECT 
                c.*,
                COUNT(mn.id) as mobile_count,
                COUNT(CASE WHEN mn.status = 'active' THEN 1 END) as active_mobile_count
            FROM clients c
            LEFT JOIN mobile_numbers mn ON c.id = mn.client_id
            ${whereClause}
            GROUP BY c.id
            ORDER BY c.client_name ASC
            LIMIT ${limitNum} OFFSET ${offset}
        `, [...queryParams]);

        res.json({
            success: true,
            data: {
                clients: rows,
                pagination: {
                    current_page: pageNum,
                    total_pages: Math.ceil(countRows[0].total / limitNum),
                    total_records: countRows[0].total,
                    per_page: limitNum
                }
            }
        });

    } catch (error) {
        console.error('Get clients error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Get client by ID
router.get('/:id', auth, async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM clients WHERE id = ?',
            [req.params.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Client not found'
            });
        }

        // Get mobile numbers for this client
        const [mobileRows] = await pool.execute(`
            SELECT mn.*, p.plan_name 
            FROM mobile_numbers mn
            LEFT JOIN plans p ON mn.current_plan_id = p.id
            WHERE mn.client_id = ?
            ORDER BY mn.mobile_number
        `, [req.params.id]);

        res.json({
            success: true,
            data: {
                client: rows[0],
                mobile_numbers: mobileRows
            }
        });

    } catch (error) {
        console.error('Get client error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Create client
router.post('/', async (req, res) => {
    try {
        const {
            client_name,
            contact_person,
            email,
            phone,
            address,
            city,
            state,
            pincode,
            gstin,
            billing_cycle,
            next_billing_month,
            status
        } = req.body;

        console.log('Received fields:', {
            client_name, contact_person, email, phone, address, 
            city, state, pincode, gstin, billing_cycle, next_billing_month, status
        });

        if (!client_name) {
            return res.status(400).json({
                success: false,
                message: 'Client name is required'
            });
        }

        const clientBillingCycle = billing_cycle || 'monthly';
        // Use provided next_billing_month or calculate it
        const nextBillingMonthValue = next_billing_month || calculateNextBillingMonth(clientBillingCycle);

        console.log('Calculated values:', { clientBillingCycle, nextBillingMonthValue });

        const [result] = await pool.execute(`
            INSERT INTO clients 
            (client_name, contact_person, email, phone, address, city, state, pincode, gstin, billing_cycle, next_billing_month, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            client_name,
            contact_person || null,
            email,
            phone || null,
            address || null,
            city || null,
            state || null,
            pincode || null,
            gstin || null,
            clientBillingCycle,
            nextBillingMonthValue,
            status || 'active'
        ]);

        res.status(201).json({
            success: true,
            message: 'Client created successfully',
            data: {
                client_id: result.insertId
            }
        });

    } catch (error) {
        console.error('Create client error:', error);
        console.error('Request body:', req.body);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({
                success: false,
                message: 'Client with this name already exists'
            });
        }
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Update client
router.put('/:id', async (req, res) => {
    try {
        const {
            client_name,
            contact_person,
            email,
            phone,
            address,
            city,
            state,
            pincode,
            gstin,
            billing_cycle,
            next_billing_month,
            status
        } = req.body;

        if (!client_name) {
            return res.status(400).json({
                success: false,
                message: 'Client name is required'
            });
        }

        const clientBillingCycle = billing_cycle || 'monthly';
        // Use provided next_billing_month or calculate it
        const nextBillingMonthValue = next_billing_month || calculateNextBillingMonth(clientBillingCycle);

        const [result] = await pool.execute(`
            UPDATE clients 
            SET client_name = ?, contact_person = ?, email = ?, phone = ?, address = ?, 
                city = ?, state = ?, pincode = ?, gstin = ?, billing_cycle = ?, next_billing_month = ?, status = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            client_name,
            contact_person || null,
            email,
            phone || null,
            address || null,
            city || null,
            state || null,
            pincode || null,
            gstin || null,
            clientBillingCycle,
            nextBillingMonthValue,
            status,
            req.params.id
        ]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Client not found'
            });
        }

        res.json({
            success: true,
            message: 'Client updated successfully'
        });

    } catch (error) {
        console.error('Update client error:', error);
        console.error('Request body:', req.body);
        console.error('Client ID:', req.params.id);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    }
});

// Delete client
router.delete('/:id', async (req, res) => {
    try {
        // Check if client has mobile numbers
        const [mobileCheck] = await pool.execute(
            'SELECT COUNT(*) as count FROM mobile_numbers WHERE client_id = ?',
            [req.params.id]
        );

        if (mobileCheck[0].count > 0) {
            return res.status(400).json({
                success: false,
                message: 'Cannot delete client with active mobile numbers'
            });
        }

        const [result] = await pool.execute(
            'DELETE FROM clients WHERE id = ?',
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Client not found'
            });
        }

        res.json({
            success: true,
            message: 'Client deleted successfully'
        });

    } catch (error) {
        console.error('Delete client error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

module.exports = router;
