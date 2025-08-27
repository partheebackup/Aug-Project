const mysql = require('mysql2/promise');
const fs = require('fs');
require('dotenv').config();

async function exportDatabaseSchema() {
    let connection;
    try {
        console.log('🔄 Connecting to database...');
        connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'mobile_recharge_app'
        });

        console.log('✅ Connected to database');

        let sqlDump = `-- Mobile Recharge Management System Database Schema
-- Generated on: ${new Date().toISOString()}
-- Database: ${process.env.DB_NAME || 'mobile_recharge_app'}

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

-- --------------------------------------------------------

`;

        // Get all tables
        const [tables] = await connection.execute('SHOW TABLES');
        
        for (const tableRow of tables) {
            const tableName = Object.values(tableRow)[0];
            console.log(`📋 Exporting table: ${tableName}`);

            // Get CREATE TABLE statement
            const [createTable] = await connection.execute(`SHOW CREATE TABLE \`${tableName}\``);
            const createStatement = createTable[0]['Create Table'];

            sqlDump += `-- Table structure for table \`${tableName}\`

DROP TABLE IF EXISTS \`${tableName}\`;
${createStatement};

`;

            // Export essential data for certain tables
            if (['users', 'settings', 'plans'].includes(tableName)) {
                const [rows] = await connection.execute(`SELECT * FROM \`${tableName}\``);
                
                if (rows.length > 0) {
                    sqlDump += `-- Data for table \`${tableName}\`

`;
                    for (const row of rows) {
                        const columns = Object.keys(row);
                        const values = Object.values(row).map(val => {
                            if (val === null) return 'NULL';
                            if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
                            if (val instanceof Date) return `'${val.toISOString().slice(0, 19).replace('T', ' ')}'`;
                            return val;
                        });

                        sqlDump += `INSERT INTO \`${tableName}\` (\`${columns.join('`, `')}\`) VALUES (${values.join(', ')});
`;
                    }
                    sqlDump += '\n';
                }
            }
        }

        sqlDump += `COMMIT;

-- --------------------------------------------------------
-- Production Database Setup Complete
-- --------------------------------------------------------
`;

        // Write to file
        fs.writeFileSync('../database-schema.sql', sqlDump);
        console.log('✅ Database schema exported to database-schema.sql');

        // Also create a sample data file
        let sampleData = `-- Sample Data for Mobile Recharge Management System
-- Run this after the main schema to populate with test data

`;

        // Export sample clients
        const [sampleClients] = await connection.execute('SELECT * FROM clients LIMIT 3');
        if (sampleClients.length > 0) {
            sampleData += `-- Sample Clients\n`;
            for (const client of sampleClients) {
                const columns = Object.keys(client);
                const values = Object.values(client).map(val => {
                    if (val === null) return 'NULL';
                    if (typeof val === 'string') return `'${val.replace(/'/g, "''")}'`;
                    if (val instanceof Date) return `'${val.toISOString().slice(0, 19).replace('T', ' ')}'`;
                    return val;
                });
                sampleData += `INSERT INTO clients (\`${columns.join('`, `')}\`) VALUES (${values.join(', ')});
`;
            }
        }

        fs.writeFileSync('../sample-data.sql', sampleData);
        console.log('✅ Sample data exported to sample-data.sql');

    } catch (error) {
        console.error('❌ Export failed:', error.message);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

exportDatabaseSchema();
