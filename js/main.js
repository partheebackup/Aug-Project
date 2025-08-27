// Main application JavaScript
class ModernWebApp {
    constructor() {
        this.currentModule = 'dashboard';
        this.sidebarCollapsed = false;
        this.init();
    }

    init() {
        this.bindEvents();
        this.showModule(this.currentModule);
        this.updateActiveNavLink();
    }

    bindEvents() {
        // Menu toggle functionality
        const menuToggle = document.getElementById('menuToggle');
        if (menuToggle) {
            menuToggle.addEventListener('click', () => this.toggleSidebar());
        }

        // Navigation links
        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const module = link.getAttribute('data-module');
                if (module) {
                    this.switchModule(module);
                }
            });
        });

        // Settings form submission
        const settingsForm = document.querySelector('.settings-form');
        if (settingsForm) {
            const saveButton = settingsForm.querySelector('.btn-primary');
            if (saveButton) {
                saveButton.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.saveSettings();
                });
            }
        }

        // Theme selector
        const themeSelect = document.getElementById('theme');
        if (themeSelect) {
            themeSelect.addEventListener('change', (e) => {
                this.changeTheme(e.target.value);
            });
        }

        // Responsive sidebar behavior
        this.handleResponsive();
        window.addEventListener('resize', () => this.handleResponsive());
    }

    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
            this.sidebarCollapsed = !this.sidebarCollapsed;
            if (this.sidebarCollapsed) {
                sidebar.classList.add('collapsed');
            } else {
                sidebar.classList.remove('collapsed');
            }
        }
    }

    switchModule(moduleName) {
        // Hide all modules
        const modules = document.querySelectorAll('.module');
        modules.forEach(module => {
            module.classList.remove('active');
        });

        // Show selected module
        const targetModule = document.getElementById(moduleName);
        if (targetModule) {
            targetModule.classList.add('active');
            this.currentModule = moduleName;
            this.updateActiveNavLink();
        }

        // Auto-collapse sidebar on mobile after selection
        if (window.innerWidth <= 768) {
            this.sidebarCollapsed = true;
            const sidebar = document.getElementById('sidebar');
            if (sidebar) {
                sidebar.classList.add('collapsed');
            }
        }
    }

    updateActiveNavLink() {
        // Remove active class from all nav links
        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.classList.remove('active');
        });

        // Add active class to current module's nav link
        const activeLink = document.querySelector(`[data-module="${this.currentModule}"]`);
        if (activeLink) {
            activeLink.classList.add('active');
        }
    }

    showModule(moduleName) {
        const targetModule = document.getElementById(moduleName);
        if (targetModule) {
            targetModule.classList.add('active');
        }
    }

    saveSettings() {
        const appName = document.getElementById('appName')?.value;
        const theme = document.getElementById('theme')?.value;
        const notifications = document.querySelector('input[type="checkbox"]')?.checked;

        // Simulate saving settings
        this.showNotification('Settings saved successfully!', 'success');
        
        // Update app title if changed
        if (appName) {
            const titleElement = document.querySelector('.app-title');
            if (titleElement) {
                titleElement.textContent = appName;
            }
        }

        console.log('Settings saved:', { appName, theme, notifications });
    }

    changeTheme(theme) {
        // Basic theme switching functionality
        const body = document.body;
        body.classList.remove('theme-light', 'theme-dark', 'theme-auto');
        
        if (theme === 'dark') {
            body.classList.add('theme-dark');
            this.applyDarkTheme();
        } else if (theme === 'light') {
            body.classList.add('theme-light');
            this.applyLightTheme();
        } else {
            body.classList.add('theme-auto');
            this.applyAutoTheme();
        }
        
        this.showNotification(`Theme changed to ${theme}`, 'info');
    }

    applyDarkTheme() {
        // Apply dark theme styles
        document.documentElement.style.setProperty('--bg-color', '#1a1a1a');
        document.documentElement.style.setProperty('--text-color', '#ffffff');
        document.documentElement.style.setProperty('--card-bg', '#2d2d2d');
    }

    applyLightTheme() {
        // Apply light theme styles
        document.documentElement.style.setProperty('--bg-color', '#f5f5f7');
        document.documentElement.style.setProperty('--text-color', '#333333');
        document.documentElement.style.setProperty('--card-bg', '#ffffff');
    }

    applyAutoTheme() {
        // Auto theme based on system preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (prefersDark) {
            this.applyDarkTheme();
        } else {
            this.applyLightTheme();
        }
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <span>${message}</span>
                <button class="notification-close">&times;</button>
            </div>
        `;

        // Add notification styles if not already present
        if (!document.querySelector('#notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                .notification {
                    position: fixed;
                    top: 80px;
                    right: 20px;
                    padding: 12px 20px;
                    border-radius: 8px;
                    color: white;
                    z-index: 10000;
                    animation: slideIn 0.3s ease;
                }
                .notification-success { background-color: #4caf50; }
                .notification-info { background-color: #2196f3; }
                .notification-warning { background-color: #ff9800; }
                .notification-error { background-color: #f44336; }
                .notification-content {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }
                .notification-close {
                    background: none;
                    border: none;
                    color: white;
                    cursor: pointer;
                    font-size: 18px;
                }
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
            `;
            document.head.appendChild(style);
        }

        // Add to document
        document.body.appendChild(notification);

        // Close button functionality
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => {
            notification.remove();
        });

        // Auto remove after 3 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 3000);
    }

    handleResponsive() {
        const sidebar = document.getElementById('sidebar');
        if (window.innerWidth <= 768) {
            // Mobile view - collapse sidebar by default
            if (sidebar && !this.sidebarCollapsed) {
                this.sidebarCollapsed = true;
                sidebar.classList.add('collapsed');
            }
        } else {
            // Desktop view - expand sidebar
            if (sidebar && this.sidebarCollapsed) {
                this.sidebarCollapsed = false;
                sidebar.classList.remove('collapsed');
            }
        }
    }

    // Utility method to animate counters
    animateCounters() {
        const counters = document.querySelectorAll('.stat-number');
        counters.forEach(counter => {
            const target = parseInt(counter.textContent.replace(/[^\d]/g, ''));
            let current = 0;
            const increment = target / 50;
            const timer = setInterval(() => {
                current += increment;
                if (current >= target) {
                    counter.textContent = counter.textContent.replace(/[\d,]+/, target.toLocaleString());
                    clearInterval(timer);
                } else {
                    counter.textContent = counter.textContent.replace(/[\d,]+/, Math.floor(current).toLocaleString());
                }
            }, 30);
        });
    }

    // Method to update dashboard stats (simulated data)
    updateDashboardStats() {
        const stats = {
            users: Math.floor(Math.random() * 1000) + 1000,
            revenue: Math.floor(Math.random() * 50000) + 40000,
            projects: Math.floor(Math.random() * 20) + 30,
            completion: Math.floor(Math.random() * 20) + 80
        };

        // Update the values
        const statElements = document.querySelectorAll('.stat-number');
        if (statElements[0]) statElements[0].textContent = stats.users.toLocaleString();
        if (statElements[1]) statElements[1].textContent = `$${stats.revenue.toLocaleString()}`;
        if (statElements[2]) statElements[2].textContent = stats.projects;
        if (statElements[3]) statElements[3].textContent = `${stats.completion}%`;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const app = new ModernWebApp();
    
    // Animate counters after a short delay
    setTimeout(() => {
        app.animateCounters();
    }, 500);
    
    // Update dashboard stats every 30 seconds (simulated real-time data)
    setInterval(() => {
        if (app.currentModule === 'dashboard') {
            app.updateDashboardStats();
        }
    }, 30000);
});

// Service Worker registration for PWA capabilities (optional)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}
