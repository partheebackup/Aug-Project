const { pool } = require('../config/database');

async function initializeSettings() {
    try {
        console.log('🔧 Initializing seller settings...');

        const settings = [
            // Company Information
            ['company_name', 'Akchayaa Agencies', 'text', 'Company/Organization name'],
            ['company_address', '1/6, Sriram Nagar, Anaimalai - 642104', 'textarea', 'Complete company address'],
            ['company_contact', '96325 33303', 'text', 'Primary contact number'],
            ['company_email', 'akchayaaa@gmail.com', 'email', 'Company email address'],
            ['company_gst', '33AACFA1234A1Z5', 'text', 'GST registration number'],
            
            // Bank Account Details
            ['bank_name', 'State Bank of India', 'text', 'Bank name for payments'],
            ['bank_account_number', '12345678901234', 'text', 'Bank account number'],
            ['bank_ifsc', 'SBIN0001234', 'text', 'Bank IFSC code'],
            ['bank_branch', 'Anaimalai Branch', 'text', 'Bank branch name'],
            ['bank_account_holder', 'Akchayaa Agencies', 'text', 'Account holder name'],
            
            // Authorized Person Details
            ['authorized_person_name', 'Authorized Person', 'text', 'Name of authorized signatory'],
            ['authorized_person_designation', 'Manager', 'text', 'Designation of authorized person'],
            
            // File Paths for Images
            ['signature_path', '', 'file', 'Path to authorized person signature image'],
            ['stamp_path', '', 'file', 'Path to company seal/stamp image'],
            ['logo_path', '', 'file', 'Path to company logo image'],
            
            // Invoice Settings
            ['invoice_prefix', 'AKC', 'text', 'Prefix for invoice numbers'],
            ['invoice_terms', 'Payment due within 30 days from invoice date', 'textarea', 'Invoice terms and conditions'],
            
            // Email Settings (for future use)
            ['email_host', 'smtp.gmail.com', 'text', 'SMTP host for email'],
            ['email_port', '587', 'number', 'SMTP port'],
            ['email_user', '', 'email', 'SMTP username'],
            ['email_pass', '', 'password', 'SMTP password']
        ];

        for (const [key, value, type, description] of settings) {
            try {
                // Insert or update setting
                await pool.execute(`
                    INSERT INTO settings (setting_key, setting_value, setting_type, description, created_at, updated_at) 
                    VALUES (?, ?, ?, ?, NOW(), NOW())
                    ON DUPLICATE KEY UPDATE 
                    setting_value = VALUES(setting_value),
                    setting_type = VALUES(setting_type),
                    description = VALUES(description),
                    updated_at = NOW()
                `, [key, value, type, description]);
                
                console.log(`✅ ${key}: ${value}`);
            } catch (error) {
                console.error(`❌ Error setting ${key}:`, error.message);
            }
        }
        
        console.log('🎉 All seller settings initialized successfully!');
        console.log('\n📝 Next steps:');
        console.log('1. Upload authorized person signature image via Settings UI');
        console.log('2. Upload company seal/stamp image via Settings UI');
        console.log('3. Update bank details as needed via Settings UI');
        
    } catch (error) {
        console.error('❌ Error initializing settings:', error);
    } finally {
        await pool.end();
        process.exit(0);
    }
}

// Run if called directly
if (require.main === module) {
    initializeSettings();
}

module.exports = { initializeSettings };
