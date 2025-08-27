const mysql = require('mysql2/promise');
require('dotenv').config();

async function setupEmailSettings() {
    let connection;
    try {
        console.log('🔧 Setting up email settings...');
        
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });

        console.log('✅ Database connected');

        // Email settings - REPLACE 'YOUR_APP_PASSWORD_HERE' with the 16-character App Password from Gmail
        const emailSettings = [
            { key: 'email_host', value: 'smtp.gmail.com' },
            { key: 'email_port', value: '587' },
            { key: 'email_secure', value: 'false' },
            { key: 'email_user', value: 'akchayaaa@gmail.com' },
            { key: 'email_password', value: 'znoh harv voxa yjcn' }, // Gmail App Password for "Jio" app
            { key: 'email_from_name', value: 'Akchayaa Agencies' },
            { key: 'email_from_email', value: 'akchayaaa@gmail.com' }
        ];

        console.log('📧 Email settings to insert:');
        emailSettings.forEach(setting => {
            const displayValue = setting.key === 'email_password' ? '[HIDDEN]' : setting.value;
            console.log(`  ${setting.key}: ${displayValue}`);
        });

        // Insert or update each setting
        for (const setting of emailSettings) {
            await connection.execute(`
                INSERT INTO settings (setting_key, setting_value, created_at, updated_at) 
                VALUES (?, ?, NOW(), NOW()) 
                ON DUPLICATE KEY UPDATE 
                setting_value = VALUES(setting_value), 
                updated_at = NOW()
            `, [setting.key, setting.value]);
        }

        console.log('✅ Email settings inserted/updated successfully');

        // Verify settings
        const [rows] = await connection.execute(`
            SELECT setting_key, setting_value 
            FROM settings 
            WHERE setting_key LIKE 'email_%'
        `);

        console.log('📋 Current email settings in database:');
        rows.forEach(row => {
            const displayValue = row.setting_key === 'email_password' ? '[HIDDEN]' : row.setting_value;
            console.log(`  ${row.setting_key}: ${displayValue}`);
        });

    } catch (error) {
        console.error('❌ Error setting up email settings:', error.message);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

setupEmailSettings();
