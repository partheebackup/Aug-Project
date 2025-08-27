const mysql = require('mysql2/promise');
const axios = require('axios');
require('dotenv').config();

// Test Configuration
const BASE_URL = 'http://localhost:9005/api';
const TEST_EMAIL = 'test@example.com';

class ComprehensiveTestSuite {
    constructor() {
        this.testResults = [];
        this.authToken = null;
        this.testClientId = null;
        this.testInvoiceId = null;
        this.connection = null;
    }

    async runAllTests() {
        console.log('🚀 Starting Comprehensive Test Suite for Mobile Recharge Management System');
        console.log('=' * 80);

        try {
            await this.setupDatabase();
            await this.testDatabaseConnection();
            await this.testAuthentication();
            await this.testClientManagement();
            await this.testMobileNumberManagement();
            await this.testPlanManagement();
            await this.testInvoiceGeneration();
            await this.testPDFGeneration();
            await this.testEmailFunctionality();
            await this.testDashboardAPI();
            await this.testSettingsManagement();
            await this.testErrorHandling();
            await this.testSecurityFeatures();
            
            this.printTestSummary();
        } catch (error) {
            console.error('❌ Critical test failure:', error.message);
        } finally {
            if (this.connection) {
                await this.connection.end();
            }
        }
    }

    async setupDatabase() {
        try {
            this.connection = await mysql.createConnection({
                host: process.env.DB_HOST || 'localhost',
                user: process.env.DB_USER || 'root',
                password: process.env.DB_PASSWORD || '',
                database: process.env.DB_NAME || 'mobile_recharge_app'
            });
            this.logTest('Database Setup', true, 'Database connection established');
        } catch (error) {
            this.logTest('Database Setup', false, error.message);
            throw error;
        }
    }

    async testDatabaseConnection() {
        console.log('\n📊 Testing Database Connection & Tables...');
        
        const requiredTables = [
            'users', 'clients', 'mobile_numbers', 'plans', 
            'invoices', 'invoice_line_items', 'settings', 'addon_recharges'
        ];

        for (const table of requiredTables) {
            try {
                const [rows] = await this.connection.execute(`SELECT COUNT(*) as count FROM ${table}`);
                this.logTest(`Table: ${table}`, true, `${rows[0].count} records found`);
            } catch (error) {
                this.logTest(`Table: ${table}`, false, error.message);
            }
        }
    }

    async testAuthentication() {
        console.log('\n🔐 Testing Authentication System...');

        // Test login
        try {
            const response = await axios.post(`${BASE_URL}/auth/login`, {
                username: 'AGAdmin',
                password: 'Nithhee@5'
            });

            if (response.data.success && response.data.data && response.data.data.token) {
                this.authToken = response.data.data.token;
                this.logTest('Admin Login', true, 'Token received');
            } else {
                this.logTest('Admin Login', false, 'No token in response');
            }
        } catch (error) {
            this.logTest('Admin Login', false, error.response?.data?.message || error.message);
        }

        // Test protected route
        try {
            const response = await axios.get(`${BASE_URL}/auth/verify`, {
                headers: { 'Authorization': `Bearer ${this.authToken}` }
            });
            this.logTest('Token Verification', response.data.success, response.data.message);
        } catch (error) {
            this.logTest('Token Verification', false, error.response?.data?.message || error.message);
        }

        // Test invalid login
        try {
            await axios.post(`${BASE_URL}/auth/login`, {
                username: 'invalid',
                password: 'invalid'
            });
            this.logTest('Invalid Login Rejection', false, 'Should have been rejected');
        } catch (error) {
            this.logTest('Invalid Login Rejection', true, 'Properly rejected invalid credentials');
        }
    }

    async testClientManagement() {
        console.log('\n👥 Testing Client Management...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        // Test get all clients
        try {
            const response = await axios.get(`${BASE_URL}/clients`, { headers });
            this.logTest('Get All Clients', response.data.success, `${response.data.data.clients.length} clients found`);
            
            if (response.data.data.clients.length > 0) {
                this.testClientId = response.data.data.clients[0].id;
            }
        } catch (error) {
            this.logTest('Get All Clients', false, error.response?.data?.message || error.message);
        }

        // Test create client
        const testClient = {
            client_name: 'Test Client Ltd',
            contact_person: 'John Doe',
            email: TEST_EMAIL,
            phone: '9876543210',
            address: 'Test Address',
            city: 'Test City',
            state: 'Test State',
            pincode: '123456',
            gstin: 'TEST123456789',
            billing_cycle: 'monthly'
        };

        try {
            const response = await axios.post(`${BASE_URL}/clients`, testClient, { headers });
            if (response.data.success) {
                this.testClientId = response.data.data.client.id;
                this.logTest('Create Client', true, `Client created with ID: ${this.testClientId}`);
            } else {
                this.logTest('Create Client', false, response.data.message);
            }
        } catch (error) {
            this.logTest('Create Client', false, error.response?.data?.message || error.message);
        }

        // Test get specific client
        if (this.testClientId) {
            try {
                const response = await axios.get(`${BASE_URL}/clients/${this.testClientId}`, { headers });
                this.logTest('Get Specific Client', response.data.success, 'Client details retrieved');
            } catch (error) {
                this.logTest('Get Specific Client', false, error.response?.data?.message || error.message);
            }
        }
    }

    async testMobileNumberManagement() {
        console.log('\n📱 Testing Mobile Number Management...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        // Test get mobile numbers
        try {
            const response = await axios.get(`${BASE_URL}/mobile-numbers`, { headers });
            this.logTest('Get Mobile Numbers', response.data.success, `${response.data.data.mobileNumbers.length} numbers found`);
        } catch (error) {
            this.logTest('Get Mobile Numbers', false, error.response?.data?.message || error.message);
        }

        // Test create mobile number (if we have a test client)
        if (this.testClientId) {
            try {
                const response = await axios.post(`${BASE_URL}/mobile-numbers`, {
                    client_id: this.testClientId,
                    mobile_number: '9999999999',
                    current_plan_id: 1, // Assuming plan with ID 1 exists
                    status: 'active'
                }, { headers });
                this.logTest('Create Mobile Number', response.data.success, 'Mobile number created');
            } catch (error) {
                this.logTest('Create Mobile Number', false, error.response?.data?.message || error.message);
            }
        }
    }

    async testPlanManagement() {
        console.log('\n📋 Testing Plan Management...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        try {
            const response = await axios.get(`${BASE_URL}/plans`, { headers });
            this.logTest('Get All Plans', response.data.success, `${response.data.data.plans.length} plans found`);
        } catch (error) {
            this.logTest('Get All Plans', false, error.response?.data?.message || error.message);
        }

        // Test create plan
        try {
            const response = await axios.post(`${BASE_URL}/plans`, {
                plan_name: 'Test Plan 30GB',
                data_limit: '30GB',
                validity_days: 30,
                price: 599.00,
                description: 'Test plan for unit testing',
                status: 'active'
            }, { headers });
            this.logTest('Create Plan', response.data.success, 'Plan created successfully');
        } catch (error) {
            this.logTest('Create Plan', false, error.response?.data?.message || error.message);
        }
    }

    async testInvoiceGeneration() {
        console.log('\n🧾 Testing Invoice Generation...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        // Test get all invoices
        try {
            const response = await axios.get(`${BASE_URL}/invoices`, { headers });
            this.logTest('Get All Invoices', response.data.success, `${response.data.data.invoices.length} invoices found`);
            
            if (response.data.data.invoices.length > 0) {
                this.testInvoiceId = response.data.data.invoices[0].id;
            }
        } catch (error) {
            this.logTest('Get All Invoices', false, error.response?.data?.message || error.message);
        }

        // Test generate invoice for test client
        if (this.testClientId) {
            try {
                const response = await axios.post(`${BASE_URL}/invoices/generate`, {
                    client_id: this.testClientId,
                    billing_period_start: '2025-01-01',
                    billing_period_end: '2025-01-31'
                }, { headers });
                
                if (response.data.success) {
                    this.testInvoiceId = response.data.data.invoice_id;
                    this.logTest('Generate Invoice', true, `Invoice ${response.data.data.invoice_number} created`);
                } else {
                    this.logTest('Generate Invoice', false, response.data.message);
                }
            } catch (error) {
                this.logTest('Generate Invoice', false, error.response?.data?.message || error.message);
            }
        }
    }

    async testPDFGeneration() {
        console.log('\n📄 Testing PDF Generation...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        if (this.testInvoiceId) {
            try {
                const response = await axios.get(`${BASE_URL}/invoices/${this.testInvoiceId}/download`, {
                    headers,
                    responseType: 'arraybuffer'
                });

                if (response.status === 200 && response.data.byteLength > 1000) {
                    this.logTest('PDF Download', true, `PDF generated (${response.data.byteLength} bytes)`);
                } else {
                    this.logTest('PDF Download', false, 'PDF too small or empty');
                }
            } catch (error) {
                this.logTest('PDF Download', false, error.response?.data?.message || error.message);
            }
        } else {
            this.logTest('PDF Download', false, 'No test invoice available');
        }
    }

    async testEmailFunctionality() {
        console.log('\n📧 Testing Email Functionality...');

        // Check email settings
        try {
            const [emailSettings] = await this.connection.execute(`
                SELECT setting_key, setting_value 
                FROM settings 
                WHERE setting_key LIKE 'email_%'
            `);

            const requiredEmailSettings = ['email_host', 'email_port', 'email_user', 'email_password'];
            const availableSettings = emailSettings.map(s => s.setting_key);
            
            const hasAllSettings = requiredEmailSettings.every(setting => 
                availableSettings.includes(setting)
            );

            this.logTest('Email Settings Check', hasAllSettings, 
                hasAllSettings ? 'All email settings configured' : 'Missing email settings'
            );

            // Test email sending (if invoice exists)
            if (this.testInvoiceId && hasAllSettings) {
                const headers = { 'Authorization': `Bearer ${this.authToken}` };
                try {
                    const response = await axios.post(`${BASE_URL}/invoices/${this.testInvoiceId}/send-email`, {
                        recipientEmail: TEST_EMAIL
                    }, { headers });
                    
                    this.logTest('Send Email', response.data.success, response.data.message);
                } catch (error) {
                    this.logTest('Send Email', false, error.response?.data?.message || error.message);
                }
            }

        } catch (error) {
            this.logTest('Email Functionality', false, error.message);
        }
    }

    async testDashboardAPI() {
        console.log('\n📊 Testing Dashboard API...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        try {
            const response = await axios.get(`${BASE_URL}/dashboard/stats`, { headers });
            this.logTest('Dashboard Stats', response.data.success, 'Dashboard data retrieved');
        } catch (error) {
            this.logTest('Dashboard Stats', false, error.response?.data?.message || error.message);
        }
    }

    async testSettingsManagement() {
        console.log('\n⚙️ Testing Settings Management...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        try {
            const response = await axios.get(`${BASE_URL}/settings`, { headers });
            this.logTest('Get Settings', response.data.success, `${Object.keys(response.data.data).length} settings found`);
        } catch (error) {
            this.logTest('Get Settings', false, error.response?.data?.message || error.message);
        }

        // Test update setting
        try {
            const response = await axios.put(`${BASE_URL}/settings`, {
                company_name: 'AKCHAYAA AGENCIES (TESTED)'
            }, { headers });
            this.logTest('Update Settings', response.data.success, 'Settings updated');
        } catch (error) {
            this.logTest('Update Settings', false, error.response?.data?.message || error.message);
        }
    }

    async testErrorHandling() {
        console.log('\n🚫 Testing Error Handling...');

        const headers = { 'Authorization': `Bearer ${this.authToken}` };

        // Test 404 endpoint
        try {
            await axios.get(`${BASE_URL}/nonexistent-endpoint`, { headers });
            this.logTest('404 Handling', false, 'Should have returned 404');
        } catch (error) {
            this.logTest('404 Handling', error.response?.status === 404, '404 properly returned');
        }

        // Test invalid invoice ID
        try {
            await axios.get(`${BASE_URL}/invoices/99999`, { headers });
            this.logTest('Invalid Resource ID', false, 'Should have returned error');
        } catch (error) {
            this.logTest('Invalid Resource ID', error.response?.status >= 400, 'Error properly returned');
        }
    }

    async testSecurityFeatures() {
        console.log('\n🔒 Testing Security Features...');

        // Test unauthorized access
        try {
            await axios.get(`${BASE_URL}/clients`);
            this.logTest('Unauthorized Access Block', false, 'Should require authentication');
        } catch (error) {
            this.logTest('Unauthorized Access Block', error.response?.status === 401, 'Properly blocked unauthorized access');
        }

        // Test invalid token
        try {
            await axios.get(`${BASE_URL}/clients`, {
                headers: { 'Authorization': 'Bearer invalid-token' }
            });
            this.logTest('Invalid Token Rejection', false, 'Should reject invalid token');
        } catch (error) {
            this.logTest('Invalid Token Rejection', error.response?.status === 401, 'Invalid token properly rejected');
        }
    }

    logTest(testName, success, details) {
        const status = success ? '✅' : '❌';
        const message = `${status} ${testName}: ${details}`;
        console.log(message);
        
        this.testResults.push({
            name: testName,
            success,
            details,
            timestamp: new Date().toISOString()
        });
    }

    printTestSummary() {
        console.log('\n' + '=' * 80);
        console.log('📋 TEST SUMMARY');
        console.log('=' * 80);

        const totalTests = this.testResults.length;
        const passedTests = this.testResults.filter(t => t.success).length;
        const failedTests = totalTests - passedTests;

        console.log(`Total Tests: ${totalTests}`);
        console.log(`✅ Passed: ${passedTests}`);
        console.log(`❌ Failed: ${failedTests}`);
        console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

        if (failedTests > 0) {
            console.log('\n🚨 FAILED TESTS:');
            this.testResults
                .filter(t => !t.success)
                .forEach(test => {
                    console.log(`  ❌ ${test.name}: ${test.details}`);
                });
        }

        console.log('\n🎯 PRODUCTION READINESS:');
        if (passedTests / totalTests >= 0.9) {
            console.log('✅ System is READY for production deployment!');
        } else if (passedTests / totalTests >= 0.7) {
            console.log('⚠️  System needs minor fixes before production');
        } else {
            console.log('❌ System requires significant fixes before production');
        }
    }
}

// Run tests if this file is executed directly
if (require.main === module) {
    const testSuite = new ComprehensiveTestSuite();
    testSuite.runAllTests();
}

module.exports = ComprehensiveTestSuite;
