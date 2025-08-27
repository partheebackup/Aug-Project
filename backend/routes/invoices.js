const express = require('express');
const { pool } = require('../config/database');
const { auth, adminAuth } = require('../middleware/auth');
const { generateInvoicePDF, sanitizeTextForPDF } = require('../utils/pdfGenerator');

const router = express.Router();

// Helper function to calculate billing period
// nextBillingMonth is the start date of the NEXT billing period
// We need to calculate the CURRENT billing period that ends just before nextBillingMonth
function calculateBillingPeriod(nextBillingMonth, billingCycle) {
    const nextDate = new Date(nextBillingMonth);
    let periodStart;
    
    // The current billing period ends one day before next billing month
    const periodEnd = new Date(nextDate);
    periodEnd.setDate(periodEnd.getDate() - 1);
    
    // Calculate the start of current billing period based on billing cycle
    switch (billingCycle) {
        case 'monthly':
            // Start is 1 month before the next billing month
            periodStart = new Date(nextDate.getFullYear(), nextDate.getMonth() - 1, nextDate.getDate());
            break;
        case 'quarterly':
            // Start is 3 months before the next billing month
            periodStart = new Date(nextDate.getFullYear(), nextDate.getMonth() - 3, nextDate.getDate());
            break;
        case 'half-yearly':
            // Start is 6 months before the next billing month
            periodStart = new Date(nextDate.getFullYear(), nextDate.getMonth() - 6, nextDate.getDate());
            break;
        case 'yearly':
            // Start is 1 year before the next billing month
            periodStart = new Date(nextDate.getFullYear() - 1, nextDate.getMonth(), nextDate.getDate());
            break;
        default:
            // Default to monthly
            periodStart = new Date(nextDate.getFullYear(), nextDate.getMonth() - 1, nextDate.getDate());
    }
    
    return {
        start: periodStart.toISOString().split('T')[0],
        end: periodEnd.toISOString().split('T')[0]
    };
}

// Helper function to calculate billing end date from start date and billing cycle
// Based on user requirement: f(billing start date, billing cycle)
// e.g. if billing start date is 10-07-2025 and quarterly cycle:
// billing end date would be 09-10-2025 (3 months from start date, last day of cycle)
function calculateBillingEndDate(billingStartDate, billingCycle) {
    const startDate = new Date(billingStartDate);
    const endDate = new Date(startDate);
    
    switch (billingCycle) {
        case 'monthly':
            // Add 1 month, then subtract 1 day
            endDate.setMonth(endDate.getMonth() + 1);
            endDate.setDate(endDate.getDate() - 1);
            break;
        case 'quarterly':
            // Add 3 months, then subtract 1 day
            endDate.setMonth(endDate.getMonth() + 3);
            endDate.setDate(endDate.getDate() - 1);
            break;
        case 'half-yearly':
            // Add 6 months, then subtract 1 day
            endDate.setMonth(endDate.getMonth() + 6);
            endDate.setDate(endDate.getDate() - 1);
            break;
        case 'yearly':
            // Add 1 year, then subtract 1 day
            endDate.setFullYear(endDate.getFullYear() + 1);
            endDate.setDate(endDate.getDate() - 1);
            break;
        default:
            // Default to monthly
            endDate.setMonth(endDate.getMonth() + 1);
            endDate.setDate(endDate.getDate() - 1);
    }
    
    return endDate.toISOString().split('T')[0];
}

// Helper function to calculate next billing date from billing end date
// Next billing date is one day after the billing end date
function calculateNextBillingDate(billingEndDate) {
    const endDate = new Date(billingEndDate);
    endDate.setDate(endDate.getDate() + 1);
    return endDate.toISOString().split('T')[0];
}

// Helper function to calculate billing days (including both start and end dates)
function calculateBillingDays(startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    // Add 1 to include both start and end dates
    return Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
}

// Helper function to get GST settings from database
async function getGSTSettings() {
    try {
        const [rows] = await pool.execute(
            'SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?, ?)',
            ['cgst_percentage', 'sgst_percentage']
        );
        
        let cgstPercentage = 9; // Default 9%
        let sgstPercentage = 9; // Default 9%
        
        rows.forEach(row => {
            if (row.setting_key === 'cgst_percentage') {
                cgstPercentage = parseFloat(row.setting_value) || 9;
            } else if (row.setting_key === 'sgst_percentage') {
                sgstPercentage = parseFloat(row.setting_value) || 9;
            }
        });
        
        return {
            cgst: cgstPercentage / 100, // Convert to decimal
            sgst: sgstPercentage / 100  // Convert to decimal
        };
    } catch (error) {
        console.error('Error fetching GST settings:', error);
        return { cgst: 0.09, sgst: 0.09 }; // Default 9% each
    }
}

// Helper function to calculate billing amounts according to spec
// Base Charges = Plan Price / (1.18 × Validity Days) × Billing Days
// CESS = Base Plan Charges × 18%
// Billing Amount = Base Charges + CESS + One-Time Charges
// CGST = Billing Amount × CGST%
// SGST = Billing Amount × SGST%
function calculateBillingAmounts(planPrice, validityDays, billingDays, gstRates, addonAmount = 0) {
    // Calculate base charges according to spec
    const baseCharges = (planPrice / (1.18 * validityDays)) * billingDays;
    
    // Calculate CESS according to spec: Base Plan Charges × 18%
    const cessAmount = baseCharges * 0.18;
    
    // One-time charges (add-ons, plan change fees, etc.)
    const oneTimeCharges = addonAmount;
    
    // Billing amount before GST
    const billingAmount = baseCharges + cessAmount + oneTimeCharges;
    
    // Calculate GST
    const cgstAmount = billingAmount * gstRates.cgst;
    const sgstAmount = billingAmount * gstRates.sgst;
    
    // Total for this mobile
    const lineTotal = billingAmount + cgstAmount + sgstAmount;
    
    return {
        baseCharges: Math.round(baseCharges * 100) / 100,
        cessAmount: Math.round(cessAmount * 100) / 100,
        addonAmount: Math.round(oneTimeCharges * 100) / 100,
        cgstAmount: Math.round(cgstAmount * 100) / 100,
        sgstAmount: Math.round(sgstAmount * 100) / 100,
        lineTotal: Math.round(lineTotal * 100) / 100
    };
}

// Helper function to generate invoice number
// Helper function to get invoice prefix from settings
async function getInvoicePrefix() {
    try {
        const [rows] = await pool.execute(
            'SELECT setting_value FROM settings WHERE setting_key = ?',
            ['invoice_prefix']
        );
        return rows.length > 0 ? rows[0].setting_value : 'INV';
    } catch (error) {
        console.error('Error fetching invoice prefix:', error);
        return 'INV'; // fallback
    }
}

async function generateInvoiceNumber() {
    try {
        const prefix = await getInvoicePrefix();
        
        // Get the highest existing invoice number to determine next sequence
        const [existingInvoices] = await pool.execute(
            'SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? ORDER BY CAST(SUBSTRING_INDEX(invoice_number, "_", -1) AS UNSIGNED) DESC LIMIT 1',
            [`${prefix}_%`]
        );
        
        let sequenceNumber = 1;
        if (existingInvoices.length > 0) {
            // Extract sequence number from last invoice (after the last underscore)
            const lastInvoice = existingInvoices[0].invoice_number;
            const lastSequence = lastInvoice.split('_').pop();
            if (!isNaN(lastSequence)) {
                sequenceNumber = parseInt(lastSequence) + 1;
            }
        }
        
        // Format: AG_25-26_0018 (prefix + underscore + 4-digit sequence)
        const formattedSequence = String(sequenceNumber).padStart(4, '0');
        return `${prefix}_${formattedSequence}`;
        
    } catch (error) {
        console.error('Error generating invoice number:', error);
        // Fallback with proper format
        const prefix = 'AG_25-26';
        const timestamp = Date.now().toString().slice(-4);
        return `${prefix}_${timestamp}`;
    }
}

// Get all invoices with filters and search
router.get('/', auth, async (req, res) => {
    try {
        const { 
            page = 1, 
            limit = 25, 
            search, 
            client_id, 
            status, 
            start_date, 
            end_date 
        } = req.query;
        
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Build WHERE clause
        let whereConditions = [];
        let queryParams = [];

        // Always filter for active clients only
        whereConditions.push('c.status = ?');
        queryParams.push('active');

        if (search) {
            whereConditions.push('(i.invoice_number LIKE ? OR c.client_name LIKE ?)');
            queryParams.push(`%${search}%`, `%${search}%`);
        }

        if (client_id && client_id !== 'all') {
            whereConditions.push('i.client_id = ?');
            queryParams.push(client_id);
        }

        if (status && status !== 'all') {
            whereConditions.push('i.status = ?');
            queryParams.push(status);
        }

        if (start_date) {
            whereConditions.push('i.billing_period_start >= ?');
            queryParams.push(start_date);
        }

        if (end_date) {
            whereConditions.push('i.billing_period_end <= ?');
            queryParams.push(end_date);
        }

        const whereClause = whereConditions.length > 0 
            ? 'WHERE ' + whereConditions.join(' AND ') 
            : '';

        // Count total records
        const [countRows] = await pool.execute(`
            SELECT COUNT(*) as total 
            FROM invoices i
            JOIN clients c ON i.client_id = c.id
            ${whereClause}
        `, queryParams);

        // Get invoices
        const [rows] = await pool.execute(`
            SELECT 
                i.*,
                c.client_name,
                c.contact_person,
                c.email as client_email,
                u.username as generated_by_user,
                (SELECT COUNT(*) FROM invoice_line_items ili WHERE ili.invoice_id = i.id) as line_items_count
            FROM invoices i
            JOIN clients c ON i.client_id = c.id
            LEFT JOIN users u ON i.generated_by = u.id
            ${whereClause}
            ORDER BY i.generated_at DESC
            LIMIT ${limitNum} OFFSET ${offset}
        `, [...queryParams]);

        res.json({
            success: true,
            data: {
                invoices: rows,
                pagination: {
                    current_page: pageNum,
                    total_pages: Math.ceil(countRows[0].total / limitNum),
                    total_records: countRows[0].total,
                    per_page: limitNum
                }
            }
        });

    } catch (error) {
        console.error('Get invoices error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});
// Get invoice by ID with line items
router.get('/:id', auth, async (req, res) => {
    try {
        const [invoiceRows] = await pool.execute(`
            SELECT 
                i.*,
                c.client_name,
                c.contact_person,
                c.email,
                c.phone,
                c.address,
                c.city,
                c.state,
                c.pincode,
                c.gstin
            FROM invoices i
            JOIN clients c ON i.client_id = c.id
            WHERE i.id = ?
        `, [req.params.id]);

        if (invoiceRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        // Get line items
        const [lineItems] = await pool.execute(`
            SELECT 
                ili.*,
                mn.mobile_number,
                p.plan_name
            FROM invoice_line_items ili
            JOIN mobile_numbers mn ON ili.mobile_number_id = mn.id
            LEFT JOIN plans p ON ili.plan_id = p.id
            WHERE ili.invoice_id = ?
            ORDER BY mn.mobile_number
        `, [req.params.id]);

        res.json({
            success: true,
            data: {
                invoice: invoiceRows[0],
                line_items: lineItems
            }
        });

    } catch (error) {
        console.error('Get invoice error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Generate test invoices for all clients
router.post('/generate-test-invoices', auth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        const userId = req.user ? req.user.id : 1;

        // Get all active clients with their billing information and mobile numbers
        const [clients] = await connection.execute(`
            SELECT DISTINCT c.id, c.client_name, c.billing_cycle, c.next_billing_month 
            FROM clients c
            INNER JOIN mobile_numbers mn ON c.id = mn.client_id
            WHERE c.status = 'active' 
            AND c.next_billing_month IS NOT NULL
            AND mn.status = 'active'
            AND mn.current_plan_id IS NOT NULL
        `);

        console.log(`Found ${clients.length} clients for invoice generation:`, clients.map(c => ({ id: c.id, name: c.client_name, billing_month: c.next_billing_month })));

        if (clients.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No active clients found with billing information and billable mobile numbers'
            });
        }

        const generatedInvoices = [];
        
        await connection.beginTransaction();

        for (const client of clients) {
            try {
                // For automatic billing: Calculate billing period based on client's billing cycle
                // The current billing period should end one day before next_billing_month
                const nextBillingDate = new Date(client.next_billing_month);
                
                // End date is one day before next billing date
                const periodEnd = new Date(nextBillingDate);
                periodEnd.setDate(periodEnd.getDate() - 1);
                
                // Start date depends on billing cycle
                let periodStart;
                switch (client.billing_cycle) {
                    case 'monthly':
                        periodStart = new Date(nextBillingDate.getFullYear(), nextBillingDate.getMonth() - 1, nextBillingDate.getDate());
                        break;
                    case 'quarterly':
                        periodStart = new Date(nextBillingDate.getFullYear(), nextBillingDate.getMonth() - 3, nextBillingDate.getDate());
                        break;
                    case 'half-yearly':
                        periodStart = new Date(nextBillingDate.getFullYear(), nextBillingDate.getMonth() - 6, nextBillingDate.getDate());
                        break;
                    case 'yearly':
                        periodStart = new Date(nextBillingDate.getFullYear() - 1, nextBillingDate.getMonth(), nextBillingDate.getDate());
                        break;
                    default:
                        // Default to monthly
                        periodStart = new Date(nextBillingDate.getFullYear(), nextBillingDate.getMonth() - 1, nextBillingDate.getDate());
                }
                
                const billingPeriod = {
                    start: periodStart.toISOString().split('T')[0],
                    end: periodEnd.toISOString().split('T')[0]
                };
                
                // Check if invoice already exists for this period
                const [existingInvoice] = await connection.execute(`
                    SELECT id FROM invoices 
                    WHERE client_id = ? AND billing_period_start = ? AND billing_period_end = ?
                `, [client.id, billingPeriod.start, billingPeriod.end]);

                if (existingInvoice.length > 0) {
                    console.log(`Invoice already exists for client ${client.client_name}`);
                    continue;
                }

                console.log(`Processing client: ${client.client_name}, billing period: ${billingPeriod.start} to ${billingPeriod.end}`);

                // Generate invoice number
                const invoiceNumber = await generateInvoiceNumber();

                // Get mobile numbers for this client that have plans assigned
                const [mobileNumbers] = await connection.execute(`
                    SELECT id, mobile_number, current_plan_id 
                    FROM mobile_numbers 
                    WHERE client_id = ? AND status = 'active' AND current_plan_id IS NOT NULL
                `, [client.id]);

                if (mobileNumbers.length === 0) {
                    console.log(`No billable mobile numbers for client ${client.client_name}`);
                    continue;
                }

                // Get GST settings
                const gstRates = await getGSTSettings();

                // Calculate totals
                let totalBaseCharges = 0;
                let totalCess = 0;
                let totalAddonCharges = 0;
                let totalCgst = 0;
                let totalSgst = 0;
                const lineItemsData = [];

                // For each mobile number, create base plan line items
                for (const mobile of mobileNumbers) {
                    if (mobile.current_plan_id) {
                        // Get plan details with validity_days
                        const [planRows] = await connection.execute(
                            'SELECT * FROM plans WHERE id = ?',
                            [mobile.current_plan_id]
                        );

                        if (planRows.length > 0) {
                            const plan = planRows[0];
                            const planPrice = parseFloat(plan.price || 0);
                            const validityDays = parseInt(plan.validity_days || 30);
                            const billingDays = calculateBillingDays(billingPeriod.start, billingPeriod.end);
                            
                            // Get total add-on recharges for this mobile number within the billing period
                            const [addonRecharges] = await connection.execute(`
                                SELECT COALESCE(SUM(ar.amount), 0) as total_addon_amount
                                FROM addon_recharges ar
                                WHERE ar.mobile_number_id = ? 
                                AND ar.recharge_date >= ? 
                                AND ar.recharge_date <= ?
                            `, [mobile.id, billingPeriod.start, billingPeriod.end]);

                            const totalAddonAmount = parseFloat(addonRecharges[0].total_addon_amount || 0);
                            
                            // Calculate amounts according to specification with addon amount included
                            const amounts = calculateBillingAmounts(planPrice, validityDays, billingDays, gstRates, totalAddonAmount);

                            totalBaseCharges += amounts.baseCharges;
                            totalCess += amounts.cessAmount;
                            totalAddonCharges += amounts.addonAmount;
                            totalCgst += amounts.cgstAmount;
                            totalSgst += amounts.sgstAmount;

                            lineItemsData.push({
                                mobile_number_id: mobile.id,
                                item_type: 'base_plan',
                                plan_id: plan.id,
                                description: `Base Plan - ${plan.plan_name}`,
                                billing_days: billingDays,
                                base_amount: amounts.baseCharges,
                                cess_amount: amounts.cessAmount,
                                addon_amount: amounts.addonAmount, // Total add-on amount for this mobile
                                cgst_amount: amounts.cgstAmount,
                                sgst_amount: amounts.sgstAmount,
                                line_total: amounts.lineTotal
                            });
                        }
                    }
                }

                if (lineItemsData.length === 0) {
                    console.log(`No billable items for client ${client.client_name}`);
                    continue;
                }

                const grandTotal = totalBaseCharges + totalCess + totalAddonCharges + totalCgst + totalSgst;

                // Insert invoice
                const [invoiceResult] = await connection.execute(`
                    INSERT INTO invoices (
                        invoice_number, client_id, billing_period_start, billing_period_end,
                        total_base_charges, total_cess, total_addon_charges, total_cgst, total_sgst,
                        grand_total, status, generated_by, generated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, NOW())
                `, [
                    invoiceNumber, client.id, billingPeriod.start, billingPeriod.end,
                    totalBaseCharges, totalCess, totalAddonCharges, totalCgst, totalSgst,
                    grandTotal, userId
                ]);

                const invoiceId = invoiceResult.insertId;

                // Insert line items
                for (const lineItem of lineItemsData) {
                    await connection.execute(`
                        INSERT INTO invoice_line_items (
                            invoice_id, mobile_number_id, item_type, plan_id, description,
                            billing_days, base_amount, cess_amount, addon_amount,
                            cgst_amount, sgst_amount, line_total
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        invoiceId, lineItem.mobile_number_id, lineItem.item_type, lineItem.plan_id,
                        lineItem.description, lineItem.billing_days, lineItem.base_amount,
                        lineItem.cess_amount, lineItem.addon_amount, lineItem.cgst_amount,
                        lineItem.sgst_amount, lineItem.line_total
                    ]);
                }

                generatedInvoices.push({
                    client_name: client.client_name,
                    invoice_number: invoiceNumber,
                    billing_period: `${billingPeriod.start} to ${billingPeriod.end}`,
                    grand_total: grandTotal,
                    line_items_count: lineItemsData.length
                });

            } catch (clientError) {
                console.error(`Error generating invoice for client ${client.client_name}:`, clientError);
            }
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: `Generated ${generatedInvoices.length} test invoices successfully`,
            data: {
                generated_invoices: generatedInvoices
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Generate test invoices error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    } finally {
        connection.release();
    }
});

// Update invoice status
router.put('/:id/status', auth, async (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['draft', 'sent', 'paid'];
        
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status. Must be: draft, sent, or paid'
            });
        }

        const updateFields = ['status = ?'];
        const updateValues = [status];

        if (status === 'sent') {
            updateFields.push('sent_at = NOW()');
        } else if (status === 'paid') {
            updateFields.push('paid_at = NOW()');
        }

        const [result] = await pool.execute(`
            UPDATE invoices 
            SET ${updateFields.join(', ')}, updated_at = NOW()
            WHERE id = ?
        `, [...updateValues, req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        res.json({
            success: true,
            message: `Invoice status updated to ${status}`
        });

    } catch (error) {
        console.error('Update invoice status error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Generate invoice for specific client with custom date
router.post('/generate-custom', auth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        const { client_ids, invoice_date, billing_period_start, billing_period_end } = req.body;
        const userId = req.user ? req.user.id : 1;

        // Support both single client_id and array of client_ids for backward compatibility
        let clientIds = [];
        if (client_ids && Array.isArray(client_ids)) {
            clientIds = client_ids;
        } else if (req.body.client_id) {
            clientIds = [req.body.client_id];
        } else {
            return res.status(400).json({
                success: false,
                message: 'client_ids (array) or client_id and invoice_date are required'
            });
        }

        if (!invoice_date) {
            return res.status(400).json({
                success: false,
                message: 'invoice_date is required'
            });
        }

        await connection.beginTransaction();

        const results = [];
        let totalInvoicesCreated = 0;

        for (const client_id of clientIds) {
            try {
                // Get client's billing information
                const [clientRows] = await connection.execute(`
                    SELECT billing_cycle, next_billing_month FROM clients WHERE id = ?
                `, [client_id]);

                if (clientRows.length === 0) {
                    results.push({
                        client_id,
                        status: 'error',
                        message: 'Client not found'
                    });
                    continue;
                }

                const client = clientRows[0];

                // Calculate billing period for manual invoice generation
                let periodStart, periodEnd;
                if (billing_period_start && billing_period_end) {
                    // Use provided billing period
                    periodStart = billing_period_start;
                    periodEnd = billing_period_end;
                } else {
                    // For manual invoice generation:
                    // Start Date = Invoice Date (as given by user) - this is the billing start date
                    // End Date = Calculate based on billing cycle using the new function
                    periodStart = invoice_date;
                    
                    // Calculate end date based on billing cycle and start date
                    periodEnd = calculateBillingEndDate(periodStart, client.billing_cycle);
                }

                // Check if invoice already exists for this client and period
                const [existingInvoice] = await connection.execute(`
                    SELECT id FROM invoices 
                    WHERE client_id = ? AND billing_period_start = ? AND billing_period_end = ?
                `, [client_id, periodStart, periodEnd]);

                if (existingInvoice.length > 0) {
                    results.push({
                        client_id,
                        status: 'skipped',
                        message: 'Invoice already exists for this period'
                    });
                    continue;
                }

                // Generate invoice number using unified format
                const invoiceNumber = await generateInvoiceNumber();

                // Get mobile numbers for this client with their recharge data
                const [mobileNumbers] = await connection.execute(`
                    SELECT DISTINCT mn.id, mn.mobile_number, mn.current_plan_id
                    FROM mobile_numbers mn
                    WHERE mn.client_id = ? AND mn.status = 'active' AND mn.current_plan_id IS NOT NULL
                `, [client_id]);

                if (mobileNumbers.length === 0) {
                    results.push({
                        client_id,
                        status: 'skipped',
                        message: 'No active mobile numbers with plans found'
                    });
                    continue;
                }

                // Get GST settings
                const gstRates = await getGSTSettings();

                let totalBaseCharges = 0;
                let totalCess = 0;
                let totalAddonCharges = 0;
                let totalCgst = 0;
                let totalSgst = 0;
                const lineItemsData = [];

                // Generate line items for each mobile number
                for (const mobile of mobileNumbers) {
                    if (mobile.current_plan_id) {
                        const [planRows] = await connection.execute(
                            'SELECT * FROM plans WHERE id = ?',
                            [mobile.current_plan_id]
                        );

                        if (planRows.length > 0) {
                            const plan = planRows[0];
                            const planPrice = parseFloat(plan.price || 0);
                            const validityDays = parseInt(plan.validity_days || 30);
                            const billingDays = calculateBillingDays(periodStart, periodEnd);
                            
                            // Get total add-on recharges for this mobile number within the billing period
                            const [addonRecharges] = await connection.execute(`
                                SELECT COALESCE(SUM(ar.amount), 0) as total_addon_amount
                                FROM addon_recharges ar
                                WHERE ar.mobile_number_id = ? 
                                AND ar.recharge_date >= ? 
                                AND ar.recharge_date <= ?
                            `, [mobile.id, periodStart, periodEnd]);

                            const totalAddonAmount = parseFloat(addonRecharges[0].total_addon_amount || 0);
                            
                            // Calculate amounts according to specification with addon amount included
                            const amounts = calculateBillingAmounts(planPrice, validityDays, billingDays, gstRates, totalAddonAmount);

                            totalBaseCharges += amounts.baseCharges;
                            totalCess += amounts.cessAmount;
                            totalAddonCharges += amounts.addonAmount;
                            totalCgst += amounts.cgstAmount;
                            totalSgst += amounts.sgstAmount;

                            lineItemsData.push({
                                mobile_number_id: mobile.id,
                                item_type: 'base_plan',
                                plan_id: plan.id,
                                description: `Base Plan - ${plan.plan_name}`,
                                billing_days: billingDays,
                                base_amount: amounts.baseCharges,
                                cess_amount: amounts.cessAmount,
                                addon_amount: amounts.addonAmount, // Total add-on amount for this mobile
                                cgst_amount: amounts.cgstAmount,
                                sgst_amount: amounts.sgstAmount,
                                line_total: amounts.lineTotal
                            });
                        }
                    }
                }

                if (lineItemsData.length === 0) {
                    results.push({
                        client_id,
                        status: 'skipped',
                        message: 'No billable items found'
                    });
                    continue;
                }

                const grandTotal = totalBaseCharges + totalCess + totalAddonCharges + totalCgst + totalSgst;

                // Insert invoice with custom date
                const [invoiceResult] = await connection.execute(`
                    INSERT INTO invoices (
                        invoice_number, client_id, billing_period_start, billing_period_end,
                        total_base_charges, total_cess, total_addon_charges, total_cgst, total_sgst,
                        grand_total, status, generated_by, generated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, NOW())
                `, [
                    invoiceNumber, client_id, periodStart, periodEnd,
                    totalBaseCharges, totalCess, totalAddonCharges, totalCgst, totalSgst,
                    grandTotal, userId
                ]);

                const invoiceId = invoiceResult.insertId;

                // Insert line items
                for (const lineItem of lineItemsData) {
                    await connection.execute(`
                        INSERT INTO invoice_line_items (
                            invoice_id, mobile_number_id, item_type, plan_id, description,
                            billing_days, base_amount, cess_amount, addon_amount,
                            cgst_amount, sgst_amount, line_total
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        invoiceId, lineItem.mobile_number_id, lineItem.item_type, lineItem.plan_id,
                        lineItem.description, lineItem.billing_days, lineItem.base_amount,
                        lineItem.cess_amount, lineItem.addon_amount, lineItem.cgst_amount,
                        lineItem.sgst_amount, lineItem.line_total
                    ]);
                }

                results.push({
                    client_id,
                    status: 'created',
                    invoice_id: invoiceId,
                    invoice_number: invoiceNumber,
                    grand_total: grandTotal,
                    line_items_count: lineItemsData.length
                });

                totalInvoicesCreated++;

            } catch (clientError) {
                console.error(`Error generating invoice for client ${client_id}:`, clientError);
                results.push({
                    client_id,
                    status: 'error',
                    message: clientError.message
                });
            }
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: `Generated ${totalInvoicesCreated} invoices successfully`,
            data: {
                invoices_created: totalInvoicesCreated,
                results: results
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Generate custom invoice error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    } finally {
        connection.release();
    }
});

// Generate invoice for specific client
router.post('/generate', auth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        const { client_id, billing_period_start, billing_period_end } = req.body;
        const userId = req.user ? req.user.id : 1;

        if (!client_id || !billing_period_start) {
            return res.status(400).json({
                success: false,
                message: 'client_id and billing_period_start are required'
            });
        }

        // Get client's billing cycle to calculate end date if not provided
        let finalBillingEndDate = billing_period_end;
        if (!billing_period_end) {
            const [clientRows] = await connection.execute(`
                SELECT billing_cycle FROM clients WHERE id = ?
            `, [client_id]);

            if (clientRows.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Client not found'
                });
            }

            const client = clientRows[0];
            finalBillingEndDate = calculateBillingEndDate(billing_period_start, client.billing_cycle);
        }

        await connection.beginTransaction();

        // Check if invoice already exists
        const [existingInvoice] = await connection.execute(`
            SELECT id FROM invoices 
            WHERE client_id = ? AND billing_period_start = ? AND billing_period_end = ?
        `, [client_id, billing_period_start, finalBillingEndDate]);

        if (existingInvoice.length > 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Invoice already exists for this period'
            });
        }

        // Generate invoice number
        const invoiceNumber = await generateInvoiceNumber();

        // Get mobile numbers for this client with their recharge data
        const [mobileNumbers] = await connection.execute(`
            SELECT DISTINCT mn.id, mn.mobile_number, mn.current_plan_id
            FROM mobile_numbers mn
            WHERE mn.client_id = ? AND mn.status = 'active' AND mn.current_plan_id IS NOT NULL
        `, [client_id]);

        if (mobileNumbers.length === 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'No active mobile numbers with plans found for this client'
            });
        }

        // Get GST settings
        const gstRates = await getGSTSettings();

        let totalBaseCharges = 0;
        let totalCess = 0;
        let totalAddonCharges = 0;
        let totalCgst = 0;
        let totalSgst = 0;
        const lineItemsData = [];

        // Generate line items for each mobile number
        for (const mobile of mobileNumbers) {
            if (mobile.current_plan_id) {
                // Get plan details with validity_days
                const [planRows] = await connection.execute(
                    'SELECT * FROM plans WHERE id = ?',
                    [mobile.current_plan_id]
                );

                if (planRows.length > 0) {
                    const plan = planRows[0];
                    const planPrice = parseFloat(plan.price || 0);
                    const validityDays = parseInt(plan.validity_days || 30);
                    const billingDays = calculateBillingDays(billing_period_start, finalBillingEndDate);
                    
                    // Get total add-on recharges for this mobile number within the billing period
                    const [addonRecharges] = await connection.execute(`
                        SELECT COALESCE(SUM(ar.amount), 0) as total_addon_amount
                        FROM addon_recharges ar
                        WHERE ar.mobile_number_id = ? 
                        AND ar.recharge_date >= ? 
                        AND ar.recharge_date <= ?
                    `, [mobile.id, billing_period_start, finalBillingEndDate]);

                    const totalAddonAmount = parseFloat(addonRecharges[0].total_addon_amount || 0);
                    
                    // Calculate amounts according to specification with addon amount included
                    const amounts = calculateBillingAmounts(planPrice, validityDays, billingDays, gstRates, totalAddonAmount);

                    totalBaseCharges += amounts.baseCharges;
                    totalCess += amounts.cessAmount;
                    totalAddonCharges += amounts.addonAmount;
                    totalCgst += amounts.cgstAmount;
                    totalSgst += amounts.sgstAmount;

                    lineItemsData.push({
                        mobile_number_id: mobile.id,
                        item_type: 'base_plan',
                        plan_id: plan.id,
                        description: `Base Plan - ${plan.plan_name}`,
                        billing_days: billingDays,
                        base_amount: amounts.baseCharges,
                        cess_amount: amounts.cessAmount,
                        addon_amount: amounts.addonAmount, // Total add-on amount for this mobile
                        cgst_amount: amounts.cgstAmount,
                        sgst_amount: amounts.sgstAmount,
                        line_total: amounts.lineTotal
                    });
                }
            }
        }

        if (lineItemsData.length === 0) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'No billable items found for the specified period'
            });
        }

        const grandTotal = totalBaseCharges + totalCess + totalAddonCharges + totalCgst + totalSgst;

        // Insert invoice
        const [invoiceResult] = await connection.execute(`
            INSERT INTO invoices (
                invoice_number, client_id, billing_period_start, billing_period_end,
                total_base_charges, total_cess, total_addon_charges, total_cgst, total_sgst,
                grand_total, status, generated_by, generated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, NOW())
        `, [
            invoiceNumber, client_id, billing_period_start, finalBillingEndDate,
            totalBaseCharges, totalCess, totalAddonCharges, totalCgst, totalSgst,
            grandTotal, userId
        ]);

        const invoiceId = invoiceResult.insertId;

        // Insert line items
        for (const lineItem of lineItemsData) {
            await connection.execute(`
                INSERT INTO invoice_line_items (
                    invoice_id, mobile_number_id, item_type, plan_id, description,
                    billing_days, base_amount, cess_amount, addon_amount,
                    cgst_amount, sgst_amount, line_total
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                invoiceId, lineItem.mobile_number_id, lineItem.item_type, lineItem.plan_id,
                lineItem.description, lineItem.billing_days, lineItem.base_amount,
                lineItem.cess_amount, lineItem.addon_amount, lineItem.cgst_amount,
                lineItem.sgst_amount, lineItem.line_total
            ]);
        }

        await connection.commit();

        res.status(201).json({
            success: true,
            message: 'Invoice generated successfully',
            data: {
                invoice_id: invoiceId,
                invoice_number: invoiceNumber,
                grand_total: grandTotal,
                line_items_count: lineItemsData.length
            }
        });

    } catch (error) {
        await connection.rollback();
        console.error('Generate invoice error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error: ' + error.message
        });
    } finally {
        connection.release();
    }
});

// Delete invoice (only drafts)
router.delete('/:id', auth, async (req, res) => {
    const connection = await pool.getConnection();
    
    try {
        await connection.beginTransaction();

        // Check if invoice exists and is a draft
        const [invoiceCheck] = await connection.execute(
            'SELECT id, status, invoice_number FROM invoices WHERE id = ?', 
            [req.params.id]
        );

        if (invoiceCheck.length === 0) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        const invoice = invoiceCheck[0];
        if (invoice.status !== 'draft') {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: 'Only draft invoices can be deleted'
            });
        }

        // Delete line items first
        await connection.execute('DELETE FROM invoice_line_items WHERE invoice_id = ?', [req.params.id]);

        // Delete invoice
        const [result] = await connection.execute('DELETE FROM invoices WHERE id = ?', [req.params.id]);

        await connection.commit();

        res.json({
            success: true,
            message: `Draft invoice ${invoice.invoice_number} deleted successfully`
        });

    } catch (error) {
        await connection.rollback();
        console.error('Delete invoice error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    } finally {
        connection.release();
    }
});

// Download invoice as PDF
router.get('/:id/download', auth, async (req, res) => {
    try {
        const { id } = req.params;

        // Get invoice with details
        const [invoiceRows] = await pool.execute(`
            SELECT 
                i.*,
                c.client_name,
                c.contact_person,
                c.email as client_email,
                c.address as client_address,
                c.gstin as client_gstin,
                u.username as generated_by_user
            FROM invoices i
            JOIN clients c ON i.client_id = c.id
            LEFT JOIN users u ON i.generated_by = u.id
            WHERE i.id = ?
        `, [id]);

        if (invoiceRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        const invoice = invoiceRows[0];

        // Get line items
        const [lineItems] = await pool.execute(`
            SELECT 
                ili.*,
                mn.mobile_number,
                p.plan_name
            FROM invoice_line_items ili
            LEFT JOIN mobile_numbers mn ON ili.mobile_number_id = mn.id
            LEFT JOIN plans p ON ili.plan_id = p.id
            WHERE ili.invoice_id = ?
            ORDER BY mn.mobile_number
        `, [id]);

        // Get seller settings from database
        const [settingsRows] = await pool.execute(`
            SELECT setting_key, setting_value 
            FROM settings 
            WHERE setting_key IN (
                'company_name', 'company_address', 'company_contact', 'company_email', 'company_gst',
                'bank_name', 'bank_account_number', 'bank_ifsc', 'bank_branch',
                'authorized_person_name', 'authorized_person_designation'
            )
        `);
        
        const settings = {};
        settingsRows.forEach(row => {
            settings[row.setting_key] = row.setting_value || '';
        });

        // === ENHANCED PDF GENERATION WITH COMPLETE BRANDING ===
        const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
        const pdfDoc = await PDFDocument.create();
        const page = pdfDoc.addPage([595, 842]); // A4 size
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

        const { width, height } = page.getSize();
        let yPosition = height - 40;

        // === COMPANY BRANDING HEADER ===
        page.drawRectangle({
            x: 50,
            y: yPosition - 30,
            width: width - 100,
            height: 80,
            borderColor: rgb(0.2, 0.3, 0.7),
            borderWidth: 2,
            color: rgb(0.95, 0.97, 1),
        });

        // Company name (large, prominent)
        page.drawText(sanitizeTextForPDF(settings.company_name || 'AKCHAYAA AGENCIES'), {
            x: 60,
            y: yPosition,
            size: 24,
            font: boldFont,
            color: rgb(0.1, 0.2, 0.6),
        });

        // Invoice title (right side)
        page.drawText('TAX INVOICE', {
            x: 420,
            y: yPosition,
            size: 20,
            font: boldFont,
            color: rgb(0.8, 0.1, 0.1),
        });

        yPosition -= 25;

        // Company address and details
        if (settings.company_address) {
            page.drawText(`Address: ${sanitizeTextForPDF(settings.company_address)}`, {
                x: 60,
                y: yPosition,
                size: 10,
                font: font,
                color: rgb(0.2, 0.2, 0.2),
            });
            yPosition -= 12;
        }

        const contactLine = [];
        if (settings.company_contact) {
            contactLine.push(`Phone: ${settings.company_contact}`);
        }
        if (settings.company_email) {
            contactLine.push(`Email: ${settings.company_email}`);
        }

        if (contactLine.length > 0) {
            page.drawText(contactLine.join(' | '), {
                x: 60,
                y: yPosition,
                size: 10,
                font: font,
                color: rgb(0.2, 0.2, 0.2),
            });
        }
        // This section should be removed as we already fixed it above
        if (contactLine.length > 0) {
            page.drawText(contactLine.join('  |  '), {
                x: 60,
                y: yPosition,
                size: 9,
                font: font,
                color: rgb(0.2, 0.2, 0.2),
            });
            yPosition -= 12;
        }

        if (settings.company_gst) {
            page.drawText(`GSTIN: ${sanitizeTextForPDF(settings.company_gst)}`, {
                x: 60,
                y: yPosition,
                size: 10,
                font: boldFont,
                color: rgb(0.1, 0.4, 0.1),
            });
        }

        // Invoice details (right side box)
        const invBoxY = yPosition + 15;
        page.drawRectangle({
            x: 380,
            y: invBoxY - 45,
            width: 165,
            height: 50,
            borderColor: rgb(0.7, 0.7, 0.7),
            borderWidth: 1,
            color: rgb(0.98, 0.98, 0.98),
        });

        page.drawText(`Invoice #: ${invoice.invoice_number}`, {
            x: 390,
            y: invBoxY - 10,
            size: 10,
            font: boldFont,
            color: rgb(0, 0, 0),
        });

        page.drawText(`Date: ${new Date(invoice.generated_at).toLocaleDateString('en-IN')}`, {
            x: 390,
            y: invBoxY - 25,
            size: 9,
            font: font,
            color: rgb(0, 0, 0),
        });

        page.drawText(`Period: ${new Date(invoice.billing_period_start).toLocaleDateString('en-IN')} to ${new Date(invoice.billing_period_end).toLocaleDateString('en-IN')}`, {
            x: 390,
            y: invBoxY - 38,
            size: 8,
            font: font,
            color: rgb(0, 0, 0),
        });

        // === BILL TO SECTION ===
        yPosition = height - 180;
        page.drawText('BILL TO:', {
            x: 50,
            y: yPosition,
            size: 12,
            font: boldFont,
            color: rgb(0.1, 0.1, 0.1),
        });

        yPosition -= 20;
        page.drawRectangle({
            x: 50,
            y: yPosition - 60,
            width: 300,
            height: 70,
            borderColor: rgb(0.8, 0.8, 0.8),
            borderWidth: 1,
            color: rgb(0.99, 0.99, 0.99),
        });

        page.drawText(sanitizeTextForPDF(invoice.client_name || 'N/A'), {
            x: 60,
            y: yPosition - 10,
            size: 14,
            font: boldFont,
            color: rgb(0, 0, 0),
        });

        if (invoice.contact_person) {
            page.drawText(`Contact: ${invoice.contact_person}`, {
                x: 60,
                y: yPosition - 25,
                size: 9,
                font: font,
                color: rgb(0.3, 0.3, 0.3),
            });
        }

        if (invoice.client_address) {
            const addressLines = invoice.client_address.substring(0, 80).match(/.{1,35}/g) || [invoice.client_address];
            let addrY = yPosition - 40;
            for (const line of addressLines.slice(0, 2)) {
                page.drawText(line, {
                    x: 60,
                    y: addrY,
                    size: 9,
                    font: font,
                    color: rgb(0.2, 0.2, 0.2),
                });
                addrY -= 10;
            }
        }

        if (invoice.client_gstin) {
            page.drawText(`GSTIN: ${invoice.client_gstin}`, {
                x: 60,
                y: yPosition - 55,
                size: 9,
                font: boldFont,
                color: rgb(0.1, 0.4, 0.1),
            });
        }

        // === LINE ITEMS TABLE ===
        yPosition = height - 280;
        
        // Table header with enhanced styling
        page.drawRectangle({
            x: 50,
            y: yPosition - 5,
            width: 495,
            height: 20,
            color: rgb(0.2, 0.3, 0.7),
        });

        const headers = [
            { text: 'Mobile Number', x: 55, width: 90 },
            { text: 'Plan', x: 150, width: 60 },
            { text: 'Days', x: 215, width: 35 },
            { text: 'Base Amt', x: 255, width: 50 },
            { text: 'CESS', x: 310, width: 40 },
            { text: 'Add-on', x: 355, width: 45 },
            { text: 'CGST', x: 405, width: 40 },
            { text: 'SGST', x: 450, width: 40 },
            { text: 'Total', x: 495, width: 45 }
        ];

        headers.forEach(header => {
            page.drawText(header.text, {
                x: header.x,
                y: yPosition + 5,
                size: 9,
                font: boldFont,
                color: rgb(1, 1, 1),
            });
        });

        // Table rows with alternating colors
        yPosition -= 25;
        let rowCount = 0;
        for (const item of lineItems) {
            // Alternating row colors
            const isEven = rowCount % 2 === 0;
            if (!isEven) {
                page.drawRectangle({
                    x: 50,
                    y: yPosition - 2,
                    width: 495,
                    height: 15,
                    color: rgb(0.97, 0.97, 0.97),
                });
            }

            // Convert all amounts to numbers safely
            const baseAmount = parseFloat(item.base_amount || 0);
            const cessAmount = parseFloat(item.cess_amount || 0);
            const addonAmount = parseFloat(item.addon_amount || 0);
            const cgstAmount = parseFloat(item.cgst_amount || 0);
            const sgstAmount = parseFloat(item.sgst_amount || 0);
            const lineTotal = parseFloat(item.line_total || 0);

            const rowData = [
                { text: sanitizeTextForPDF(item.mobile_number || 'N/A'), x: 55 },
                { text: sanitizeTextForPDF((item.plan_name || 'N/A').substring(0, 12)), x: 150 },
                { text: item.billing_days?.toString() || '0', x: 225 },
                { text: sanitizeTextForPDF(`Rs.${baseAmount.toFixed(2)}`), x: 255 },
                { text: sanitizeTextForPDF(`Rs.${cessAmount.toFixed(2)}`), x: 310 },
                { text: sanitizeTextForPDF(`Rs.${addonAmount.toFixed(2)}`), x: 355 },
                { text: sanitizeTextForPDF(`Rs.${cgstAmount.toFixed(2)}`), x: 405 },
                { text: sanitizeTextForPDF(`Rs.${sgstAmount.toFixed(2)}`), x: 450 },
                { text: sanitizeTextForPDF(`Rs.${lineTotal.toFixed(2)}`), x: 495 }
            ];

            rowData.forEach(cell => {
                page.drawText(cell.text, {
                    x: cell.x,
                    y: yPosition,
                    size: 8,
                    font: font,
                    color: rgb(0, 0, 0),
                });
            });

            yPosition -= 15;
            rowCount++;
        }

        // === TOTALS SECTION ===
        yPosition -= 20;
        page.drawLine({
            start: { x: 350, y: yPosition },
            end: { x: 545, y: yPosition },
            thickness: 1,
            color: rgb(0.5, 0.5, 0.5),
        });

        yPosition -= 15;
        const subtotal = (parseFloat(invoice.total_base_charges || 0) + parseFloat(invoice.total_cess || 0) + parseFloat(invoice.total_addon_charges || 0));
        const totalCGST = parseFloat(invoice.total_cgst || 0);
        const totalSGST = parseFloat(invoice.total_sgst || 0);
        const grandTotal = parseFloat(invoice.grand_total || 0);

        const totalsData = [
            { label: 'Subtotal:', amount: subtotal },
            { label: 'CGST (9%):', amount: totalCGST },
            { label: 'SGST (9%):', amount: totalSGST }
        ];

        totalsData.forEach(total => {
            page.drawText(total.label, { x: 420, y: yPosition, size: 10, font: font });
            page.drawText(sanitizeTextForPDF(`Rs.${total.amount.toFixed(2)}`), { x: 500, y: yPosition, size: 10, font: font });
            yPosition -= 15;
        });

        // Grand total with emphasis
        page.drawRectangle({
            x: 400,
            y: yPosition - 5,
            width: 145,
            height: 20,
            color: rgb(0.9, 0.95, 1),
            borderColor: rgb(0.2, 0.3, 0.7),
            borderWidth: 1,
        });

        page.drawText('GRAND TOTAL:', { x: 410, y: yPosition + 5, size: 12, font: boldFont, color: rgb(0.1, 0.2, 0.6) });
        page.drawText(sanitizeTextForPDF(`Rs.${grandTotal.toFixed(2)}`), { x: 500, y: yPosition + 5, size: 12, font: boldFont, color: rgb(0.8, 0.1, 0.1) });

        // === ENHANCED BANKING DETAILS SECTION ===
        yPosition -= 40;
        if (settings.bank_name || settings.bank_account_number) {
            page.drawText('PAYMENT DETAILS', { 
                x: 50, 
                y: yPosition, 
                size: 14, 
                font: boldFont,
                color: rgb(0.1, 0.2, 0.6)
            });
            
            yPosition -= 20;
            
            // Enhanced banking details box
            page.drawRectangle({
                x: 50,
                y: yPosition - 70,
                width: 320,
                height: 75,
                borderColor: rgb(0.2, 0.3, 0.7),
                borderWidth: 2,
                color: rgb(0.98, 0.99, 1),
            });
            
            yPosition -= 10;
            
            const bankDetails = [
                { label: '🏦 Bank Name:', value: settings.bank_name },
                { label: '💳 A/c Number:', value: settings.bank_account_number },
                { label: '🔢 IFSC Code:', value: settings.bank_ifsc },
                { label: '🏢 Branch:', value: settings.bank_branch }
            ];

            bankDetails.forEach(detail => {
                if (detail.value) {
                    page.drawText(`${detail.label} ${detail.value}`, { 
                        x: 60, 
                        y: yPosition, 
                        size: 10, 
                        font: font,
                        color: rgb(0.1, 0.1, 0.1)
                    });
                    yPosition -= 14;
                }
            });
        }

        // === AUTHORIZED PERSON SECTION ===
        yPosition -= 20;
        page.drawText(`For ${settings.company_name || 'AKCHAYAA AGENCIES'}`, { 
            x: 400, 
            y: yPosition, 
            size: 10, 
            font: font,
            color: rgb(0.3, 0.3, 0.3)
        });
        
        yPosition -= 40;
        if (settings.authorized_person_name) {
            page.drawText(settings.authorized_person_name, { 
                x: 400, 
                y: yPosition, 
                size: 12, 
                font: boldFont,
                color: rgb(0, 0, 0)
            });
            yPosition -= 12;
            
            if (settings.authorized_person_designation) {
                page.drawText(settings.authorized_person_designation, { 
                    x: 400, 
                    y: yPosition, 
                    size: 9, 
                    font: font,
                    color: rgb(0.4, 0.4, 0.4)
                });
            }
        } else {
            page.drawText('Authorized Signatory', { 
                x: 400, 
                y: yPosition, 
                size: 10, 
                font: font,
                color: rgb(0.5, 0.5, 0.5)
            });
        }

        // Footer
        yPosition -= 30;
        page.drawText(sanitizeTextForPDF('Thank you for your business!'), {
            x: 50,
            y: yPosition,
            size: 11,
            font: boldFont,
            color: rgb(0.1, 0.5, 0.1),
        });

        const pdfBytes = await pdfDoc.save();

        // Set proper headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoice.invoice_number}.pdf"`);
        res.setHeader('Content-Length', pdfBytes.length);
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        
        // Send the PDF
        res.end(Buffer.from(pdfBytes), 'binary');

    } catch (error) {
        console.error('Download invoice error:', error);
        
        // Send proper error response
        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                message: 'Failed to generate PDF',
                error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
            });
        }
    }
});

// Test endpoint to verify billing calculation
router.get('/test-billing-calculation', auth, async (req, res) => {
    try {
        // Get a sample plan for testing
        const [plans] = await pool.execute('SELECT * FROM plans WHERE status = ? LIMIT 1', ['active']);
        if (plans.length === 0) {
            return res.json({
                success: false,
                message: 'No active plans found for testing'
            });
        }

        const plan = plans[0];
        const planPrice = parseFloat(plan.price);
        const validityDays = parseInt(plan.validity_days);
        const billingDays = 30; // Test with 30 days
        
        // Get GST settings
        const gstRates = await getGSTSettings();
        
        // Calculate amounts using the new function
        const amounts = calculateBillingAmounts(planPrice, validityDays, billingDays, gstRates);
        
        res.json({
            success: true,
            data: {
                plan_info: {
                    name: plan.plan_name,
                    price: planPrice,
                    validity_days: validityDays
                },
                calculation_input: {
                    billing_days: billingDays,
                    gst_rates: gstRates
                },
                formula_breakdown: {
                    base_charges_formula: `(${planPrice} / (1.18 × ${validityDays})) × ${billingDays}`,
                    cess_formula: `${amounts.baseCharges} × 0.18`,
                    cgst_formula: `(${amounts.baseCharges} + ${amounts.cessAmount}) × ${gstRates.cgst}`,
                    sgst_formula: `(${amounts.baseCharges} + ${amounts.cessAmount}) × ${gstRates.sgst}`
                },
                calculated_amounts: amounts
            }
        });
    } catch (error) {
        console.error('Test billing calculation error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Calculate billing dates helper endpoint
router.post('/calculate-billing-dates', auth, async (req, res) => {
    try {
        const { client_id, billing_start_date } = req.body;

        if (!client_id || !billing_start_date) {
            return res.status(400).json({
                success: false,
                message: 'client_id and billing_start_date are required'
            });
        }

        // Get client's billing cycle
        const [clientRows] = await pool.execute(`
            SELECT billing_cycle FROM clients WHERE id = ?
        `, [client_id]);

        if (clientRows.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Client not found'
            });
        }

        const client = clientRows[0];
        const billingEndDate = calculateBillingEndDate(billing_start_date, client.billing_cycle);
        const nextBillingDate = calculateNextBillingDate(billingEndDate);

        res.json({
            success: true,
            data: {
                billing_start_date: billing_start_date,
                billing_end_date: billingEndDate,
                next_billing_date: nextBillingDate,
                billing_cycle: client.billing_cycle,
                billing_days: calculateBillingDays(billing_start_date, billingEndDate)
            }
        });
    } catch (error) {
        console.error('Calculate billing dates error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
});

// Send invoice via email
router.post('/:id/send-email', auth, async (req, res) => {
    try {
        const { id } = req.params;
        const { recipientEmail } = req.body;

        console.log(`📧 Email request for invoice ${id}, recipient: ${recipientEmail}`);

        // Get invoice with details (same query as PDF download)
        const [invoiceRows] = await pool.execute(`
            SELECT 
                i.*,
                c.client_name,
                c.contact_person,
                c.email as client_email,
                c.address as client_address,
                c.gstin as client_gstin,
                u.username as generated_by_user
            FROM invoices i
            JOIN clients c ON i.client_id = c.id
            LEFT JOIN users u ON i.generated_by = u.id
            WHERE i.id = ?
        `, [id]);

        if (invoiceRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        const invoice = invoiceRows[0];
        const emailTo = recipientEmail || invoice.client_email;

        if (!emailTo) {
            return res.status(400).json({
                success: false,
                message: 'No email address provided'
            });
        }

        console.log(`📧 Sending to email: ${emailTo}`);

        // Get line items for PDF generation
        const [lineItems] = await pool.execute(`
            SELECT 
                ili.*,
                mn.mobile_number,
                p.plan_name
            FROM invoice_line_items ili
            LEFT JOIN mobile_numbers mn ON ili.mobile_number_id = mn.id
            LEFT JOIN plans p ON ili.plan_id = p.id
            WHERE ili.invoice_id = ?
            ORDER BY mn.mobile_number
        `, [id]);

        // Get seller settings (same as PDF route for consistency)
        const [settingsRows] = await pool.execute(`
            SELECT setting_key, setting_value 
            FROM settings 
            WHERE setting_key IN (
                'company_name', 'company_address', 'company_contact', 'company_email', 'company_gst', 'company_gst_number',
                'company_pan', 'company_pan_number', 'company_cin_number', 'company_website',
                'bank_name', 'bank_account_number', 'bank_ifsc', 'bank_branch', 'bank_account_type', 'payment_instruction',
                'authorized_person_name', 'authorized_person_designation',
                'signature_path', 'stamp_path', 'logo_path',
                'email_host', 'email_port', 'email_user', 'email_password'
            )
        `);
        
        const settings = {};
        settingsRows.forEach(row => {
            settings[row.setting_key] = row.setting_value || '';
        });
        
        // Map company_gst to company_gst_number for compatibility
        if (settings.company_gst && !settings.company_gst_number) {
            settings.company_gst_number = settings.company_gst;
        }

        console.log(`📧 Using enhanced PDF generator...`);
        console.log(`📧 Email settings - Host: ${settings.email_host}, Port: ${settings.email_port}, User: ${settings.email_user}`);

        // Use the enhanced PDF generator
        const { generateInvoicePDF } = require('../utils/pdfGenerator');
        const pdfBytes = await generateInvoicePDF(invoice, lineItems, settings);

        console.log(`📧 PDF generated successfully, size: ${pdfBytes.length} bytes`);

        // Send email with PDF attachment
        const emailService = require('../services/emailService');
        console.log(`📧 Attempting to send email to: ${emailTo}`);
        const result = await emailService.sendInvoice(invoice, Buffer.from(pdfBytes), emailTo);

        if (result.success) {
            // Update invoice status to 'sent' if it was 'draft'
            if (invoice.status === 'draft') {
                await pool.execute(
                    'UPDATE invoices SET status = ? WHERE id = ?',
                    ['sent', id]
                );
            }

            res.json({
                success: true,
                message: `Invoice sent successfully to ${emailTo}`,
                messageId: result.messageId
            });
        } else {
            res.status(500).json({
                success: false,
                message: 'Failed to send email',
                error: result.error
            });
        }

    } catch (error) {
        console.error('Send invoice email error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
});

module.exports = router;
