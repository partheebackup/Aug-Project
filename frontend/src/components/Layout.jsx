import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { 
  FiHome, 
  FiUsers, 
  FiSmartphone, 
  FiPackage, 
  FiPlus, 
  FiFileText, 
  FiSettings, 
  FiMenu, 
  FiX,
  FiLogOut,
  FiUser
} from 'react-icons/fi'

const Layout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, logout, isAdmin } = useAuth()
  const location = useLocation()

  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: FiHome },
    { name: 'Clients', href: '/clients', icon: FiUsers },
    { name: 'Mobile Numbers', href: '/mobile-numbers', icon: FiSmartphone },
    { name: 'Plans', href: '/plans', icon: FiPackage },
    { name: 'Add-on Recharge', href: '/addons', icon: FiPlus },
    { name: 'Invoices', href: '/invoices', icon: FiFileText },
    { name: 'Settings', href: '/settings', icon: FiSettings, adminOnly: true },
  ]

  const filteredNavigation = navigation.filter(item => !item.adminOnly || isAdmin)

  return (
    <div className="flex h-screen bg-secondary-50">
      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg transform ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0`}>
        <div className="flex items-center justify-between h-16 px-6 border-b border-secondary-200">
          <h1 className="text-xl font-bold text-primary-600">Mobile Recharge</h1>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-secondary-500 hover:text-secondary-700"
          >
            <FiX className="w-6 h-6" />
          </button>
        </div>
        
        <nav className="mt-6 px-3">
          {filteredNavigation.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.href
            
            return (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-3 py-2 mt-1 text-sm font-medium rounded-lg transition-colors duration-200 ${
                  isActive
                    ? 'bg-primary-100 text-primary-700 border-r-2 border-primary-600'
                    : 'text-secondary-600 hover:bg-secondary-100 hover:text-secondary-900'
                }`}
              >
                <Icon className="w-5 h-5 mr-3" />
                {item.name}
              </NavLink>
            )
          })}
        </nav>

        {/* User info at bottom */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-secondary-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center">
                <FiUser className="w-4 h-4 text-white" />
              </div>
            </div>
            <div className="ml-3 flex-1 min-w-0">
              <p className="text-sm font-medium text-secondary-900 truncate">
                {user?.first_name} {user?.last_name}
              </p>
              <p className="text-xs text-secondary-500 truncate">
                {user?.role === 'admin' ? 'Administrator' : 'User'}
              </p>
            </div>
            <button
              onClick={logout}
              className="ml-2 text-secondary-400 hover:text-secondary-600"
              title="Logout"
            >
              <FiLogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
        {/* Top bar */}
        <header className="bg-white shadow-sm border-b border-secondary-200">
          <div className="flex items-center justify-between h-16 px-6">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-secondary-500 hover:text-secondary-700"
            >
              <FiMenu className="w-6 h-6" />
            </button>
            
            <div className="flex items-center">
              <h2 className="text-lg font-semibold text-secondary-900 capitalize">
                {location.pathname.slice(1).replace('-', ' ') || 'Dashboard'}
              </h2>
            </div>
            
            <div className="flex items-center space-x-4">
              <span className="text-sm text-secondary-600">
                Welcome, {user?.first_name}!
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>

      {/* Sidebar overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default Layout
