const mysql = require('mysql2/promise');
const nodemailer = require('nodemailer');
require('dotenv').config();

async function testEmailService() {
    let connection;
    try {
        console.log('🔧 Testing email service...');
        
        // Connect to database
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });

        // Get email settings from database
        const [rows] = await connection.execute(`
            SELECT setting_key, setting_value 
            FROM settings 
            WHERE setting_key LIKE 'email_%'
        `);

        const settings = {};
        rows.forEach(row => {
            settings[row.setting_key] = row.setting_value;
        });

        console.log('📧 Email settings loaded from database');

        // Create transporter
        const transporter = nodemailer.createTransport({
            host: settings.email_host,
            port: parseInt(settings.email_port),
            secure: settings.email_secure === 'true',
            auth: {
                user: settings.email_user,
                pass: settings.email_password
            }
        });

        console.log('🔗 Testing SMTP connection...');
        await transporter.verify();
        console.log('✅ SMTP connection successful!');

        // Send test email
        console.log('📤 Sending test email...');
        const testEmail = {
            from: `${settings.email_from_name} <${settings.email_from_email}>`,
            to: settings.email_user, // Send to yourself
            subject: 'Test Email - Mobile Recharge System',
            html: `
                <h2>🎉 Email Service Working!</h2>
                <p>This is a test email from your Mobile Recharge Management System.</p>
                <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
                <p><strong>Status:</strong> ✅ Email functionality is working correctly!</p>
            `
        };

        await transporter.sendMail(testEmail);
        console.log('✅ Test email sent successfully!');
        console.log(`📧 Check your inbox: ${settings.email_user}`);

    } catch (error) {
        console.error('❌ Email test failed:', error.message);
        
        if (error.message.includes('535')) {
            console.log('\n💡 Solutions:');
            console.log('1. Enable "Less secure app access": https://myaccount.google.com/lesssecureapps');
            console.log('2. OR get App Password: https://myaccount.google.com/apppasswords');
        }
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

testEmailService();
