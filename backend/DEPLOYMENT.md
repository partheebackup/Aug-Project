# Mobile Recharge Backend - Production Deployment Guide

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ installed
- MySQL 8.0+ running
- npm or yarn package manager

### 1. Build for Production
```bash
cd backend
npm run build
```

### 2. Configure Environment
Update `.env` file with your production settings:
```bash
# Database Configuration
DB_HOST=your_database_host
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=mobile_recharge_app

# JWT Secret (use a strong random key)
JWT_SECRET=your_super_secret_jwt_key_for_production

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
```

### 3. Initialize Database
```bash
npm run setup-db
npm run import-data
```

### 4. Start Production Server
```bash
npm run production
```

## 📋 Production Checklist

### Security
- ✅ Helmet middleware enabled
- ✅ Rate limiting configured
- ✅ CORS properly configured
- ✅ JWT authentication
- ✅ Input validation with Joi
- ✅ SQL injection protection

### Performance
- ✅ Database connection pooling
- ✅ Request/response compression
- ✅ File upload size limits
- ✅ Production error handling

### Monitoring
- ✅ Health check endpoint (`/api/health`)
- ✅ Structured logging
- ✅ Error tracking
- ✅ Database connection monitoring

## 🌐 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/refresh` - Refresh JWT token

### Core Features
- `GET /api/dashboard` - Dashboard statistics
- `GET /api/clients` - Client management
- `GET /api/plans` - Plan management
- `GET /api/mobile-numbers` - Mobile number management
- `GET /api/recharges` - Recharge management
- `GET /api/addons` - Add-on management
- `GET /api/invoices` - Invoice management
- `GET /api/settings` - System settings

### Utilities
- `GET /api/health` - Health check
- `POST /api/upload` - File upload

## 🔧 Environment Variables

### Required
```bash
NODE_ENV=production
PORT=9005
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=mobile_recharge_app
JWT_SECRET=your_jwt_secret
```

### Optional
```bash
CORS_ORIGIN=http://localhost:4111,https://yourdomain.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
UPLOAD_PATH=./uploads
MAX_FILE_SIZE=5242880
LOG_LEVEL=info
```

## 📊 Database Schema

The system uses 11 MySQL tables:
- `users` - System users (admin/staff)
- `clients` - Customer information
- `plans` - Mobile recharge plans
- `mobile_numbers` - Customer mobile numbers
- `recharge_entries` - Recharge transactions
- `addon_recharges` - Add-on purchases
- `invoices` - Generated invoices
- `invoice_line_items` - Invoice details
- `settings` - System configuration

## 🛠️ Maintenance

### Backup Database
```bash
mysqldump -u root -p mobile_recharge_app > backup_$(date +%Y%m%d).sql
```

### View Logs
```bash
tail -f logs/app.log
```

### Update Dependencies
```bash
npm audit
npm update
```

## 🚨 Troubleshooting

### Common Issues

**Database Connection Failed**
- Check MySQL service is running
- Verify credentials in .env file
- Ensure database exists

**Port Already in Use**
- Change PORT in .env file
- Kill existing process: `lsof -ti:9005 | xargs kill`

**Email Not Working**
- Verify SMTP credentials
- Enable "Less secure app access" for Gmail
- Use App Passwords for Gmail

### Health Check
Visit `http://localhost:9005/api/health` to verify:
- Server is running
- Database connection
- Environment configuration

## 📈 Performance Tuning

### Database Optimization
```sql
-- Add indexes for better performance
CREATE INDEX idx_mobile_numbers_client_id ON mobile_numbers(client_id);
CREATE INDEX idx_recharge_entries_mobile_number_id ON recharge_entries(mobile_number_id);
CREATE INDEX idx_invoices_client_id ON invoices(client_id);
```

### Connection Pool Settings
Adjust in `config/database.js`:
```javascript
connectionLimit: process.env.DB_CONNECTION_LIMIT || 10
```

## 🔐 Security Best Practices

1. **Environment Variables**: Never commit .env files
2. **JWT Secret**: Use a strong, random key (32+ characters)
3. **Database**: Use dedicated database user with minimal privileges
4. **HTTPS**: Enable SSL/TLS in production
5. **Firewall**: Restrict database access to application server only

## 📞 Support

For issues or questions:
1. Check logs in `./logs/app.log`
2. Verify environment configuration
3. Test database connectivity
4. Review API documentation at `/api/health`
