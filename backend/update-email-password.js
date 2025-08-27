// Once you get the Gmail App Password, run this script:
const mysql = require('mysql2/promise');
require('dotenv').config();

async function updateEmailPassword() {
    let connection;
    try {
        console.log('🔧 Updating email password with App Password...');
        
        connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });

        // Replace 'YOUR_APP_PASSWORD_HERE' with the 16-character app password from Gmail
        const appPassword = 'YOUR_APP_PASSWORD_HERE'; // Example: 'abcd efgh ijkl mnop'
        
        await connection.execute(`
            UPDATE settings 
            SET setting_value = ?, updated_at = NOW() 
            WHERE setting_key = 'email_password'
        `, [appPassword]);

        console.log('✅ Email password updated successfully');
        console.log('🎉 Email functionality should now work!');

    } catch (error) {
        console.error('❌ Error updating email password:', error.message);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

updateEmailPassword();
