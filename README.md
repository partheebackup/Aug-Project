# Mobile Recharge Management System

A comprehensive web application for managing mobile recharge operations, client billing, and invoice generation. Built with React frontend and Node.js backend with MySQL database.

## Features

- **Client Management**: Manage customer information and billing cycles
- **Mobile Number Management**: Track mobile numbers and associated plans
- **Plan Management**: Configure mobile recharge plans with pricing
- **Recharge Entry**: Record recharge transactions and add-on services
- **Invoice Generation**: Generate GST-compliant invoices with PDF export
- **Dashboard Analytics**: View business metrics and performance data
- **Settings Management**: Configure system settings, GST rates, and company information
- **Authentication**: Secure JWT-based user authentication

## Project Structure

```
├── backend/                    # Node.js Express API server
│   ├── config/                # Database configuration
│   ├── middleware/            # Authentication middleware
│   ├── routes/               # API route handlers
│   ├── services/             # Business logic services
│   ├── utils/                # Utility functions
│   ├── server.js             # Main server file
│   └── package.json          # Backend dependencies
├── frontend/                  # React application
│   ├── src/                  # Source code
│   ├── public/               # Static assets
│   ├── package.json          # Frontend dependencies
│   └── vite.config.js        # Vite configuration
├── Input/                    # CSV data files for import
├── js/                       # Legacy vanilla JS (optional)
├── styles/                   # Legacy CSS (optional)
├── index.html                # Legacy HTML (optional)
└── README.md                 # This file
```

## Getting Started

### Prerequisites

- **Node.js** (v16 or higher)
- **MySQL** (v8.0 or higher)
- **npm** or **yarn** package manager

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd mobile-recharge-management
```

2. **Backend Setup**
```bash
cd backend
npm install
cp .env.example .env
# Edit .env file with your database credentials
npm run setup-db
npm run import-data
npm start
```

3. **Frontend Setup**
```bash
cd frontend
npm install
npm run dev
```

4. **Access the Application**
- Frontend: http://localhost:4111
- Backend API: http://localhost:9005
- Default Login: AGAdmin / Nithhee@5

## Environment Configuration

Create a `.env` file in the backend directory:

```env
NODE_ENV=development
PORT=9005
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=mobile_recharge_app
JWT_SECRET=your_jwt_secret
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

```

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration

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

## Technologies Used

### Backend
- **Node.js** with Express.js framework
- **MySQL** database with connection pooling
- **JWT** for authentication
- **Joi** for input validation
- **PDF-lib** for PDF generation
- **Nodemailer** for email services

### Frontend
- **React** with hooks and context
- **Vite** for build tooling
- **TailwindCSS** for styling
- **Axios** for API communication
- **React Router** for navigation

## License

This project is proprietary software. All rights reserved.

## Support

For support and questions, please contact the development team.

## Usage

### Navigation
- Click on sidebar menu items to switch between different modules
- Use the hamburger menu (☰) to toggle sidebar visibility
- The sidebar automatically collapses on mobile devices

### Available Modules
- **Dashboard**: Overview with key metrics and statistics
- **Analytics**: Placeholder for charts and data visualization
- **Users**: User management interface with sample user data
- **Settings**: Application configuration options
- **Projects**: Project management with status tracking

### Customization

#### Adding New Modules
1. Add HTML structure in `index.html`:
```html
<div class="module" id="your-module">
    <div class="module-header">
        <h2>Your Module</h2>
        <p>Description</p>
    </div>
    <div class="content-section">
        <!-- Your content here -->
    </div>
</div>
```

2. Add navigation item:
```html
<li class="nav-item">
    <a href="#" class="nav-link" data-module="your-module">
        <i class="fas fa-icon"></i>
        <span>Your Module</span>
    </a>
</li>
```

3. The JavaScript will automatically handle the module switching

#### Customizing Styles
- Modify CSS variables in `styles/main.css` for consistent theming
- Update the gradient colors in the `.header` class
- Adjust the sidebar width by changing the `.sidebar` width property

#### Adding Functionality
- Extend the `ModernWebApp` class in `js/main.js`
- Add new methods for specific module functionality
- Use the existing notification system for user feedback

## Browser Support

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## Technologies Used

- **HTML5**: Semantic markup with modern best practices
- **CSS3**: Flexbox, Grid, Custom Properties, and responsive design
- **JavaScript ES6+**: Classes, modules, and modern syntax
- **Font Awesome**: Icons for enhanced visual appeal

## Performance Features

- **Lightweight**: No external frameworks or heavy dependencies
- **Fast Loading**: Optimized CSS and JavaScript
- **Responsive Images**: Scalable icons and graphics
- **Smooth Animations**: Hardware-accelerated CSS transitions

## Development

### File Organization
- Keep HTML structure semantic and accessible
- Organize CSS with clear sections and comments
- Use modular JavaScript with class-based architecture
- Follow the established naming conventions

### Best Practices
- Mobile-first responsive design
- Progressive enhancement approach
- Semantic HTML for accessibility
- Consistent spacing and typography

## License

This project is open source and available under the [MIT License](LICENSE).

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes following the existing code style
4. Test across different browsers and devices
5. Submit a pull request

## Support

For questions or issues, please open an issue in the repository or contact the development team.

---

Built with ❤️ using vanilla web technologies for optimal performance and simplicity.
