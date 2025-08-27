const express = require('express');
const { pool } = require('../config/database');
const { auth } = require('../middleware/auth');
const { generateInvoicePDF } = require('../utils/pdfGenerator');

const router = express.Router();

// Simple, clean PDF download route
router.get('/:id/download-clean', auth, async (req, res) => {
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
                'company_name', 'company_address', 'company_contact', 'company_email', 'company_gst', 'company_gst_number',
                'company_pan', 'company_pan_number', 'company_cin_number', 'company_website',
                'bank_name', 'bank_account_number', 'bank_ifsc', 'bank_branch', 'bank_account_type', 'payment_instruction',
                'authorized_person_name', 'authorized_person_designation',
                'signature_path', 'stamp_path', 'logo_path'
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

        // Generate PDF using the robust generator
        const pdfBytes = await generateInvoicePDF(invoice, lineItems, settings);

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

module.exports = router;
