const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config();

// Production startup script
console.log('🚀 Starting Mobile Recharge Backend in Production Mode...');

// Check if required directories exist
const requiredDirs = ['uploads', 'logs'];
requiredDirs.forEach(dir => {
  const dirPath = path.join(__dirname, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`✅ Created directory: ${dir}`);
  }
});

// Check environment variables
const requiredEnvVars = [
  'DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME',
  'JWT_SECRET', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'
];

const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingVars.forEach(varName => {
    console.error(`   - ${varName}`);
  });
  console.error('📝 Please check your .env.production file');
  process.exit(1);
}

// Set production defaults
process.env.NODE_ENV = 'production';

// Start the main server
console.log('🔧 Loading main server...');
require('./server.js');
