const emailService = require('./services/emailService');

async function testEmail() {
    try {
        console.log('🧪 Testing email service...');
        console.log('📧 Initializing email transporter...');
        
        const initialized = await emailService.initializeTransporter();
        
        if (initialized) {
            console.log('✅ Email service initialization successful');
            console.log('🎉 Email functionality is working!');
            
            // Test sending a simple email
            console.log('📧 Testing email send...');
            const testResult = await emailService.sendInvoice(
                { 
                    invoice_number: 'TEST-001', 
                    client_name: 'Test Client',
                    total_amount: 1000
                },
                Buffer.from('Test PDF content'),
                'akchayaaa@gmail.com'
            );
            
            if (testResult.success) {
                console.log('✅ Test email sent successfully!');
            } else {
                console.log('❌ Test email failed:', testResult.error);
            }
            
        } else {
            console.log('❌ Email service initialization failed');
        }
        
    } catch (error) {
        console.error('❌ Error testing email:', error.message);
        console.error('Full error:', error);
    }
}

testEmail();
