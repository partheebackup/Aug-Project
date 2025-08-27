const nodemailer = require('nodemailer');
const mysql = require('mysql2/promise');
require('dotenv').config();

// Create database pool
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

class EmailService {
    constructor() {
        this.transporter = null;
    }

    async initializeTransporter() {
        try {
            console.log('📧 Initializing email transporter...');
            
            // Get email settings from database
            const [settingsRows] = await pool.execute(`
                SELECT setting_key, setting_value 
                FROM settings 
                WHERE setting_key IN (
                    'email_host', 'email_port', 'email_secure', 
                    'email_user', 'email_password', 'email_from_name', 'email_from_email'
                )
            `);

            const settings = {};
            settingsRows.forEach(row => {
                settings[row.setting_key] = row.setting_value;
            });

            console.log('📧 Email settings loaded:');
            console.log(`  Host: ${settings.email_host || 'NOT SET'}`);
            console.log(`  Port: ${settings.email_port || 'NOT SET'}`);
            console.log(`  Secure: ${settings.email_secure || 'NOT SET'}`);
            console.log(`  User: ${settings.email_user || 'NOT SET'}`);
            console.log(`  Password: ${settings.email_password ? '[SET]' : 'NOT SET'}`);
            console.log(`  From Name: ${settings.email_from_name || 'NOT SET'}`);
            console.log(`  From Email: ${settings.email_from_email || 'NOT SET'}`);

            if (!settings.email_host || !settings.email_port || !settings.email_user || !settings.email_password) {
                console.error('❌ Required email settings missing from database');
                return false;
            }

            // Create transporter
            this.transporter = nodemailer.createTransport({
                host: settings.email_host,
                port: parseInt(settings.email_port),
                secure: settings.email_secure === 'true',
                auth: {
                    user: settings.email_user,
                    pass: settings.email_password
                }
            });

            // Verify connection
            console.log('📧 Verifying email connection...');
            await this.transporter.verify();
            console.log('✅ Email service initialized successfully');
            
            return true;
        } catch (error) {
            console.error('❌ Email service initialization failed:', error);
            console.error('Error details:', error.message);
            return false;
        }
    }

    async sendInvoice(invoiceData, pdfBuffer, recipientEmail) {
        try {
            console.log(`📧 Starting sendInvoice for ${recipientEmail}`);
            
            if (!this.transporter) {
                console.log('📧 Transporter not initialized, initializing now...');
                const initialized = await this.initializeTransporter();
                if (!initialized) {
                    throw new Error('Email service not initialized');
                }
            }

            console.log('📧 Getting sender settings...');

            // Get sender settings
            const [settingsRows] = await pool.execute(`
                SELECT setting_key, setting_value 
                FROM settings 
                WHERE setting_key IN ('email_from_name', 'email_from_email', 'company_name')
            `);

            const settings = {};
            settingsRows.forEach(row => {
                settings[row.setting_key] = row.setting_value;
            });

            const emailOptions = {
                from: {
                    name: settings.email_from_name || settings.company_name || 'AKCHAYAA AGENCIES',
                    address: settings.email_from_email
                },
                to: recipientEmail,
                subject: `Invoice ${invoiceData.invoice_number} - ${settings.company_name || 'AKCHAYAA AGENCIES'}`,
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center;">
                            <h1 style="margin: 0;">${settings.company_name || 'AKCHAYAA AGENCIES'}</h1>
                            <p style="margin: 5px 0;">Tax Invoice</p>
                        </div>
                        
                        <div style="padding: 20px; background: #f8f9fa;">
                            <h2 style="color: #333;">Dear ${invoiceData.client_name},</h2>
                            
                            <p>Please find attached your invoice for the billing period:</p>
                            
                            <div style="background: white; padding: 15px; border-radius: 8px; margin: 15px 0;">
                                <table style="width: 100%; border-collapse: collapse;">
                                    <tr>
                                        <td><strong>Invoice Number:</strong></td>
                                        <td>${invoiceData.invoice_number}</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Invoice Date:</strong></td>
                                        <td>${new Date(invoiceData.invoice_date).toLocaleDateString()}</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Billing Period:</strong></td>
                                        <td>${new Date(invoiceData.billing_period_start).toLocaleDateString()} - ${new Date(invoiceData.billing_period_end).toLocaleDateString()}</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Amount:</strong></td>
                                        <td><strong>₹${invoiceData.grand_total}</strong></td>
                                    </tr>
                                </table>
                            </div>
                            
                            <p>If you have any questions about this invoice, please don't hesitate to contact us.</p>
                            
                            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; text-align: center; color: #666;">
                                <p>Thank you for your business!</p>
                                <p><strong>${settings.company_name || 'AKCHAYAA AGENCIES'}</strong></p>
                            </div>
                        </div>
                    </div>
                `,
                attachments: [{
                    filename: `invoice-${invoiceData.invoice_number}.pdf`,
                    content: pdfBuffer,
                    contentType: 'application/pdf'
                }]
            };

            const result = await this.transporter.sendMail(emailOptions);
            console.log('✅ Invoice email sent successfully:', result.messageId);
            
            return {
                success: true,
                messageId: result.messageId
            };

        } catch (error) {
            console.error('❌ Failed to send invoice email:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }
}

module.exports = new EmailService();
