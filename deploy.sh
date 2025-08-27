#!/bin/bash
# Mobile Recharge Management System - Production Deployment Script

echo "🚀 Mobile Recharge Management System - Production Deployment"
echo "============================================================"

# Check if all required files exist
echo "📋 Checking deployment files..."

FILES=(
    "backend/server.js"
    "backend/package.json"
    "backend/.env.production.template"
    "frontend/dist/index.html"
    "database-schema.sql"
    "PRODUCTION-DEPLOYMENT-GUIDE.md"
)

for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo "✅ $file"
    else
        echo "❌ $file - Missing!"
        exit 1
    fi
done

echo ""
echo "📦 Creating production package..."

# Create deployment directory
mkdir -p production-package
cd production-package

# Copy backend files
echo "📁 Copying backend files..."
cp -r ../backend/* ./
rm -rf node_modules
rm -rf tests
rm -rf logs
rm .env

# Copy frontend build
echo "📁 Copying frontend build..."
mkdir -p frontend-build
cp -r ../frontend/dist/* ./frontend-build/

# Copy database schema
echo "📁 Copying database files..."
cp ../database-schema.sql ./
cp ../sample-data.sql ./

# Copy documentation
echo "📁 Copying documentation..."
cp ../PRODUCTION-DEPLOYMENT-GUIDE.md ./
cp ../PRODUCTION-READY-SUMMARY.md ./

echo ""
echo "✅ Production package created successfully!"
echo ""
echo "📋 Deployment Checklist:"
echo "========================"
echo "1. [ ] Upload backend files to /public_html/api/"
echo "2. [ ] Upload frontend files to /public_html/"
echo "3. [ ] Import database-schema.sql via phpMyAdmin"
echo "4. [ ] Configure .env with production settings"
echo "5. [ ] Set up Node.js app in cPanel"
echo "6. [ ] Configure SSL certificate"
echo "7. [ ] Test all functionality"
echo ""
echo "🎯 Your Mobile Recharge Management System is ready for deployment!"
