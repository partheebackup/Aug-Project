const nodemailer = require('nodemailer');

async function testGmailAuth() {
    console.log('🧪 Testing Gmail SMTP Authentication...');
    
    // Test with regular password
    console.log('\n📧 Testing with regular password...');
    try {
        const transporter1 = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false, // true for 465, false for other ports
            auth: {
                user: 'akchayaaa@gmail.com',
                pass: 'May27@1992'
            }
        });
        
        await transporter1.verify();
        console.log('✅ Regular password works!');
    } catch (error) {
        console.log('❌ Regular password failed:', error.message);
        console.log('🔍 This is expected - Gmail requires App Passwords for SMTP');
    }
    
    // Instructions for App Password
    console.log('\n📋 To fix Gmail SMTP authentication:');
    console.log('1. Go to https://myaccount.google.com/');
    console.log('2. Navigate to Security → 2-Step Verification');
    console.log('3. Enable 2-Step Verification if not already enabled');
    console.log('4. Go to Security → 2-Step Verification → App passwords');
    console.log('5. Select "Mail" and generate an app password');
    console.log('6. Use the 16-character app password instead of your regular password');
    
    console.log('\n💡 Alternative: Enable "Less secure app access" (not recommended)');
    console.log('   Go to https://myaccount.google.com/lesssecureapps');
}

testGmailAuth();
