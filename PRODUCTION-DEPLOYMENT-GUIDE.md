# 🚀 Mobile Recharge Management System - Production Deployment Guide

## 📋 System Overview
- **Backend**: Node.js + Express + MySQL (Port: 3000/9005)
- **Frontend**: React + Vite + TailwindCSS (Static Build)
- **Database**: MySQL 8.0+
- **Email**: Gmail SMTP with App Password
- **Authentication**: JWT-based security

## 🌐 Hostinger Deployment Steps

### Phase 1: Database Setup
1. **Create MySQL Database in Hostinger cPanel**
   ```sql
   Database Name: mobile_recharge_app
   Username: [your_db_user]
   Password: [your_secure_password]
   ```

2. **Import Database Schema**
   - Upload `database-schema.sql` via phpMyAdmin
   - Verify all tables are created successfully

### Phase 2: Backend Deployment
1. **Upload Backend Files**
   ```
   /public_html/api/
   ├── server.js
   ├── package.json
   ├── .env
   └── [all backend folders]
   ```

2. **Environment Configuration (.env)**
   ```env
   NODE_ENV=production
   PORT=3000
   
   # Database Configuration
   DB_HOST=localhost
   DB_USER=[your_db_user]
   DB_PASSWORD=[your_db_password]
   DB_NAME=mobile_recharge_app
   
   # JWT Configuration
   JWT_SECRET=[generate_32_char_secret]
   JWT_EXPIRE=24h
   
   # Email Configuration (Gmail App Password)
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_SECURE=false
   EMAIL_USER=akchayaaa@gmail.com
   EMAIL_PASSWORD=znoh harv voxa yjcn
   
   # CORS Configuration
   FRONTEND_URL=https://yourdomain.com
   ```

3. **Install Dependencies**
   ```bash
   cd /public_html/api
   npm install --production
   ```

### Phase 3: Frontend Build & Deployment
1. **Build Frontend Locally**
   ```bash
   cd frontend
   npm run build
   ```

2. **Upload Build Files**
   ```
   /public_html/
   ├── index.html
   ├── assets/
   └── [all dist files]
   ```

3. **Update API Endpoints**
   - Replace `localhost:9005` with `yourdomain.com/api`

### Phase 4: Server Configuration

#### A. Node.js App Setup (Hostinger)
1. **Create Node.js App in cPanel**
   - App Root: `/public_html/api`
   - App URL: `yourdomain.com/api`
   - Node.js Version: 18.x or higher

2. **Configure Startup File**
   ```javascript
   // app.js (Hostinger startup file)
   const path = require('path');
   process.chdir(path.dirname(__filename));
   require('./server.js');
   ```

#### B. .htaccess Configuration
```apache
# Frontend .htaccess (/public_html/.htaccess)
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]

# API routing
RewriteRule ^api/(.*)$ /api/server.js [L,QSA]
```

## 🔧 Production Optimizations

### 1. Security Enhancements
```javascript
// Add to server.js
const helmet = require('helmet');
const rateLimit = require("express-rate-limit");

app.use(helmet());
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
}));
```

### 2. Database Connection Pooling
```javascript
// config/database.js - Production Config
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  acquireTimeout: 60000,
  timeout: 60000
});
```

### 3. Process Management
```json
// ecosystem.config.js (PM2 Configuration)
module.exports = {
  apps: [{
    name: 'mobile-recharge-api',
    script: 'server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'development'
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    }
  }]
}
```

## 📊 Performance Monitoring

### 1. Health Check Endpoint
```javascript
// Add to server.js
app.get('/api/health', async (req, res) => {
  try {
    const [dbCheck] = await pool.execute('SELECT 1');
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected',
      uptime: process.uptime()
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});
```

### 2. Logging Configuration
```javascript
// utils/logger.js
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

module.exports = logger;
```

## 🧪 Pre-Deployment Checklist

### ✅ Database Verification
- [ ] All tables created successfully
- [ ] Sample data inserted
- [ ] Database user permissions configured
- [ ] Connection string tested

### ✅ Backend Verification
- [ ] All environment variables set
- [ ] Dependencies installed
- [ ] API endpoints responding
- [ ] Authentication working
- [ ] Email functionality tested

### ✅ Frontend Verification
- [ ] Build completed successfully
- [ ] API endpoints updated
- [ ] Static files uploaded
- [ ] Routing configured correctly

### ✅ Security Verification
- [ ] HTTPS enabled
- [ ] JWT secrets configured
- [ ] Rate limiting active
- [ ] CORS configured properly
- [ ] Database credentials secure

## 🎯 Post-Deployment Testing

### 1. Automated Health Check
```bash
curl -I https://yourdomain.com/api/health
# Expected: HTTP/1.1 200 OK
```

### 2. Authentication Test
```bash
curl -X POST https://yourdomain.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"AGAdmin","password":"Nithhee@5"}'
```

### 3. Database Connectivity
```bash
curl https://yourdomain.com/api/clients \
  -H "Authorization: Bearer [your_token]"
```

## 📞 Support & Maintenance

### Monitoring URLs
- **Health Check**: `https://yourdomain.com/api/health`
- **Application**: `https://yourdomain.com`
- **API Documentation**: `https://yourdomain.com/api/docs`

### Log Locations
- **Application Logs**: `/public_html/api/logs/`
- **Access Logs**: Available in cPanel
- **Error Logs**: cPanel Error Logs section

### Backup Strategy
1. **Database**: Daily automated backups via Hostinger
2. **Files**: Weekly backups of application files
3. **Environment**: Secure storage of .env configurations

## 🚨 Troubleshooting Guide

### Common Issues & Solutions

1. **Database Connection Failed**
   - Verify DB credentials in .env
   - Check database user permissions
   - Ensure database exists

2. **API Not Responding**
   - Check Node.js app status in cPanel
   - Verify .htaccess configuration
   - Check error logs

3. **Email Not Working**
   - Verify Gmail App Password
   - Check SMTP settings
   - Test email service independently

4. **Frontend 404 Errors**
   - Verify .htaccess rewrite rules
   - Check build files uploaded correctly
   - Confirm API endpoints updated

---

## 🎉 Deployment Complete!

Your Mobile Recharge Management System is now ready for production use with:
- ✅ Secure authentication system
- ✅ Complete invoice management
- ✅ PDF generation & email functionality
- ✅ Responsive web interface
- ✅ Production-grade security
- ✅ Monitoring & logging

**Access your application at**: `https://yourdomain.com`
**API Endpoint**: `https://yourdomain.com/api`

**Default Login**: AGAdmin / Nithhee@5
