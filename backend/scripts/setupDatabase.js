const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();

const dbConfig = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true
};

async function setupDatabase() {
    let connection;
    
    try {
        console.log('🔄 Connecting to MySQL server...');
        connection = await mysql.createConnection(dbConfig);
        
        // Create database if it doesn't exist
        console.log('🔄 Creating database...');
        await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}`);
        await connection.query(`USE ${process.env.DB_NAME}`);
        
        console.log('🔄 Creating tables...');
        
        // Create tables
        const createTablesSQL = `
        -- Users table
        CREATE TABLE IF NOT EXISTS users (
            id INT PRIMARY KEY AUTO_INCREMENT,
            username VARCHAR(50) UNIQUE NOT NULL,
            email VARCHAR(100),
            password VARCHAR(255) NOT NULL,
            role ENUM('admin', 'user') DEFAULT 'user',
            first_name VARCHAR(50),
            last_name VARCHAR(50),
            is_active BOOLEAN DEFAULT TRUE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );

        -- Clients table
        CREATE TABLE IF NOT EXISTS clients (
            id INT PRIMARY KEY AUTO_INCREMENT,
            client_name VARCHAR(100) NOT NULL,
            contact_person VARCHAR(100),
            email VARCHAR(100),
            phone VARCHAR(15),
            address TEXT,
            city VARCHAR(50),
            state VARCHAR(50),
            pincode VARCHAR(10),
            gstin VARCHAR(20),
            billing_cycle ENUM('monthly', 'quarterly') DEFAULT 'monthly',
            status ENUM('active', 'inactive') DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );

        -- Plans table
        CREATE TABLE IF NOT EXISTS plans (
            id INT PRIMARY KEY AUTO_INCREMENT,
            plan_name VARCHAR(100) NOT NULL,
            operator VARCHAR(50),
            category ENUM('Base Plan', 'Add-on') DEFAULT 'Base Plan',
            price DECIMAL(10,2) NOT NULL,
            validity_days INT,
            data_limit VARCHAR(50),
            talk_time DECIMAL(10,2) DEFAULT 0,
            sms_count INT DEFAULT 0,
            description TEXT,
            status ENUM('active', 'inactive') DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );

        -- Mobile Numbers table
        CREATE TABLE IF NOT EXISTS mobile_numbers (
            id INT PRIMARY KEY AUTO_INCREMENT,
            mobile_number VARCHAR(15) UNIQUE NOT NULL,
            client_id INT NOT NULL,
            operator VARCHAR(50),
            connection_type ENUM('Prepaid', 'Postpaid') DEFAULT 'Prepaid',
            current_plan_id INT,
            plan_expiry_date DATE,
            status ENUM('active', 'overdue', 'inactive') DEFAULT 'active',
            assigned_date TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
            FOREIGN KEY (current_plan_id) REFERENCES plans(id) ON DELETE SET NULL
        );

        -- Recharge Entries table
        CREATE TABLE IF NOT EXISTS recharge_entries (
            id INT PRIMARY KEY AUTO_INCREMENT,
            mobile_number_id INT NOT NULL,
            plan_id INT NOT NULL,
            recharge_date DATE NOT NULL,
            expiry_date DATE NOT NULL,
            amount DECIMAL(10,2) NOT NULL,
            base_charges DECIMAL(10,2),
            cess_amount DECIMAL(10,2),
            cgst_amount DECIMAL(10,2),
            sgst_amount DECIMAL(10,2),
            total_amount DECIMAL(10,2),
            billing_days INT,
            notes TEXT,
            created_by INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (mobile_number_id) REFERENCES mobile_numbers(id) ON DELETE CASCADE,
            FOREIGN KEY (plan_id) REFERENCES plans(id),
            FOREIGN KEY (created_by) REFERENCES users(id)
        );

        -- Add-on Recharges table
        CREATE TABLE IF NOT EXISTS addon_recharges (
            id INT PRIMARY KEY AUTO_INCREMENT,
            mobile_number_id INT NOT NULL,
            addon_plan_id INT NOT NULL,
            recharge_date DATE NOT NULL,
            amount DECIMAL(10,2) NOT NULL,
            cgst_amount DECIMAL(10,2),
            sgst_amount DECIMAL(10,2),
            total_amount DECIMAL(10,2),
            notes TEXT,
            created_by INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (mobile_number_id) REFERENCES mobile_numbers(id) ON DELETE CASCADE,
            FOREIGN KEY (addon_plan_id) REFERENCES plans(id),
            FOREIGN KEY (created_by) REFERENCES users(id)
        );

        -- Invoices table
        CREATE TABLE IF NOT EXISTS invoices (
            id INT PRIMARY KEY AUTO_INCREMENT,
            invoice_number VARCHAR(50) UNIQUE NOT NULL,
            client_id INT NOT NULL,
            billing_period_start DATE NOT NULL,
            billing_period_end DATE NOT NULL,
            total_base_charges DECIMAL(10,2),
            total_cess DECIMAL(10,2),
            total_addon_charges DECIMAL(10,2),
            total_cgst DECIMAL(10,2),
            total_sgst DECIMAL(10,2),
            grand_total DECIMAL(10,2),
            status ENUM('draft', 'sent', 'paid') DEFAULT 'draft',
            generated_by INT,
            generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            sent_at TIMESTAMP NULL,
            paid_at TIMESTAMP NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (client_id) REFERENCES clients(id),
            FOREIGN KEY (generated_by) REFERENCES users(id)
        );

        -- Invoice Line Items table
        CREATE TABLE IF NOT EXISTS invoice_line_items (
            id INT PRIMARY KEY AUTO_INCREMENT,
            invoice_id INT NOT NULL,
            mobile_number_id INT NOT NULL,
            item_type ENUM('base_plan', 'addon', 'plan_change') DEFAULT 'base_plan',
            plan_id INT,
            description TEXT,
            billing_days INT,
            base_amount DECIMAL(10,2),
            cess_amount DECIMAL(10,2),
            addon_amount DECIMAL(10,2),
            cgst_amount DECIMAL(10,2),
            sgst_amount DECIMAL(10,2),
            line_total DECIMAL(10,2),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
            FOREIGN KEY (mobile_number_id) REFERENCES mobile_numbers(id),
            FOREIGN KEY (plan_id) REFERENCES plans(id)
        );

        -- Settings table
        CREATE TABLE IF NOT EXISTS settings (
            id INT PRIMARY KEY AUTO_INCREMENT,
            setting_key VARCHAR(100) UNIQUE NOT NULL,
            setting_value TEXT,
            setting_type ENUM('text', 'number', 'boolean', 'file') DEFAULT 'text',
            description TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        );

        -- Create indexes for performance
        CREATE INDEX idx_mobile_numbers_client ON mobile_numbers(client_id);
        CREATE INDEX idx_mobile_numbers_expiry ON mobile_numbers(plan_expiry_date);
        CREATE INDEX idx_recharge_entries_mobile ON recharge_entries(mobile_number_id);
        CREATE INDEX idx_recharge_entries_date ON recharge_entries(recharge_date);
        CREATE INDEX idx_invoices_client ON invoices(client_id);
        CREATE INDEX idx_invoice_line_items_invoice ON invoice_line_items(invoice_id);
        `;

        await connection.query(createTablesSQL);
        console.log('✅ Tables created successfully!');

        // Insert default settings
        console.log('🔄 Inserting default settings...');
        const defaultSettings = [
            ['company_name', process.env.COMPANY_NAME, 'text', 'Company name for invoices'],
            ['company_address', process.env.COMPANY_ADDRESS, 'text', 'Company address'],
            ['company_contact', process.env.COMPANY_CONTACT, 'text', 'Company contact number'],
            ['company_email', process.env.COMPANY_EMAIL, 'text', 'Company email'],
            ['company_gst', process.env.COMPANY_GST || '', 'text', 'Company GST number'],
            ['cgst_rate', process.env.DEFAULT_CGST, 'number', 'Default CGST rate'],
            ['sgst_rate', process.env.DEFAULT_SGST, 'number', 'Default SGST rate'],
            ['plan_change_charges', process.env.PLAN_CHANGE_CHARGES, 'number', 'Plan change charges'],
            ['invoice_prefix', 'INV', 'text', 'Invoice number prefix'],
            ['bank_name', '', 'text', 'Bank name for account details'],
            ['bank_account_number', '', 'text', 'Bank account number'],
            ['bank_ifsc', '', 'text', 'Bank IFSC code'],
            ['bank_branch', '', 'text', 'Bank branch name'],
            ['authorized_person_name', '', 'text', 'Name of authorized signatory'],
            ['authorized_person_designation', '', 'text', 'Designation of authorized signatory'],
            ['logo_path', '', 'file', 'Company logo path'],
            ['signature_path', '', 'file', 'Signature image path'],
            ['stamp_path', '', 'file', 'Company stamp path']
        ];

        for (const [key, value, type, desc] of defaultSettings) {
            await connection.execute(
                `INSERT IGNORE INTO settings (setting_key, setting_value, setting_type, description) VALUES (?, ?, ?, ?)`,
                [key, value, type, desc]
            );
        }

        console.log('✅ Default settings inserted!');
        console.log('✅ Database setup completed successfully!');

    } catch (error) {
        console.error('❌ Database setup failed:', error.message);
        throw error;
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

// Run if called directly
if (require.main === module) {
    setupDatabase().catch(console.error);
}

module.exports = setupDatabase;
