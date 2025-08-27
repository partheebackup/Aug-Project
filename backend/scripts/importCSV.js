const mysql = require('mysql2/promise');
const fs = require('fs').promises;
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const dbConfig = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
};

async function parseCSV(filePath) {
    try {
        const data = await fs.readFile(filePath, 'utf8');
        const lines = data.trim().split('\n');
        const headers = lines[0].split(',').map(h => h.trim());
        
        const records = [];
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
            const record = {};
            headers.forEach((header, index) => {
                record[header] = values[index] || null;
            });
            records.push(record);
        }
        
        return records;
    } catch (error) {
        console.error(`Error parsing CSV ${filePath}:`, error);
        return [];
    }
}

async function importCSVData() {
    let connection;
    
    try {
        console.log('🔄 Connecting to database...');
        connection = await mysql.createConnection(dbConfig);
        
        const inputDir = path.join(__dirname, '../../Input');
        
        // Import Users
        console.log('🔄 Importing users...');
        const users = await parseCSV(path.join(inputDir, 'users.csv'));
        for (const user of users) {
            const hashedPassword = await bcrypt.hash(user.password, 12);
            await connection.execute(
                `INSERT IGNORE INTO users (id, username, email, password, role, first_name, last_name, is_active, created_at, updated_at) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, STR_TO_DATE(?, '%d-%m-%Y %H:%i'), STR_TO_DATE(?, '%d-%m-%Y %H:%i'))`,
                [
                    user.id,
                    user.username,
                    user.email,
                    hashedPassword,
                    user.role,
                    user.first_name,
                    user.last_name,
                    user.is_active,
                    user.created_at,
                    user.updated_at
                ]
            );
        }
        console.log(`✅ Imported ${users.length} users`);

        // Import Clients
        console.log('🔄 Importing clients...');
        const clients = await parseCSV(path.join(inputDir, 'clients.csv'));
        for (const client of clients) {
            await connection.execute(
                `INSERT IGNORE INTO clients (id, client_name, contact_person, email, phone, address, city, state, pincode, gstin, billing_cycle, status, created_at, updated_at) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, STR_TO_DATE(?, '%d-%m-%Y %H:%i'), STR_TO_DATE(?, '%d-%m-%Y %H:%i'))`,
                [
                    client.id,
                    client.client_name,
                    client.contact_person,
                    client.email,
                    client.phone,
                    client.address,
                    client.city,
                    client.state,
                    client.pincode,
                    client.gstin,
                    client.billing_cycle,
                    client.status,
                    client.created_at,
                    client.updated_at
                ]
            );
        }
        console.log(`✅ Imported ${clients.length} clients`);

        // Import Plans
        console.log('🔄 Importing plans...');
        const plans = await parseCSV(path.join(inputDir, 'plans.csv'));
        for (const plan of plans) {
            await connection.execute(
                `INSERT IGNORE INTO plans (id, plan_name, operator, category, price, validity_days, data_limit, talk_time, sms_count, description, status, created_at, updated_at) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, STR_TO_DATE(?, '%d-%m-%Y %H:%i'), STR_TO_DATE(?, '%d-%m-%Y %H:%i'))`,
                [
                    plan.id,
                    plan.plan_name,
                    plan.operator,
                    plan.category,
                    plan.price,
                    plan.validity_days,
                    plan.data_limit,
                    plan.talk_time || 0,
                    plan.sms_count || 0,
                    plan.description,
                    plan.status,
                    plan.created_at,
                    plan.updated_at
                ]
            );
        }
        console.log(`✅ Imported ${plans.length} plans`);

        // Import Mobile Numbers
        console.log('🔄 Importing mobile numbers...');
        const mobileNumbers = await parseCSV(path.join(inputDir, 'mobile_numbers.csv'));
        for (const mobile of mobileNumbers) {
            await connection.execute(
                `INSERT IGNORE INTO mobile_numbers (id, mobile_number, client_id, operator, connection_type, current_plan_id, plan_expiry_date, status, assigned_date, created_at, updated_at) 
                 VALUES (?, ?, ?, ?, ?, ?, STR_TO_DATE(?, '%Y-%m-%d'), ?, STR_TO_DATE(?, '%Y-%m-%d %H:%i'), STR_TO_DATE(?, '%Y-%m-%d %H:%i'), STR_TO_DATE(?, '%Y-%m-%d %H:%i'))`,
                [
                    mobile.id,
                    mobile.mobile_number,
                    mobile.client_id,
                    mobile.operator,
                    mobile.connection_type,
                    mobile.current_plan_id,
                    mobile.plan_expiry_date,
                    mobile.status,
                    mobile.assigned_date,
                    mobile.created_at,
                    mobile.updated_at
                ]
            );
        }
        console.log(`✅ Imported ${mobileNumbers.length} mobile numbers`);

        console.log('✅ All CSV data imported successfully!');

    } catch (error) {
        console.error('❌ CSV import failed:', error.message);
        throw error;
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

// Run if called directly
if (require.main === module) {
    importCSVData().catch(console.error);
}

module.exports = importCSVData;
