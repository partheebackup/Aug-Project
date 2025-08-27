import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { FiSave, FiRefreshCw, FiMail, FiPhone, FiMapPin, FiCreditCard } from 'react-icons/fi'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const Settings = () => {
  const [settings, setSettings] = useState({
    company_name: '',
    company_address: '',
    company_phone: '',
    company_email: '',
    company_gstin: '',
    company_pan: '',
    tax_rate: 18,
    invoice_prefix: 'INV',
    currency: 'INR',
    date_format: 'DD/MM/YYYY',
    time_format: '24',
    // Banking information
    bank_name: '',
    bank_account_number: '',
    bank_ifsc: '',
    bank_branch: '',
    // Authorized person information
    authorized_person_name: '',
    authorized_person_designation: '',
    signature_path: '',
    stamp_path: '',
    // Email settings
    email_notifications: true,
    sms_notifications: false,
    reminder_days: 5,
    auto_invoice_generation: false,
    email_host: 'smtp.gmail.com',
    email_port: 587,
    email_user: '',
    email_password: '',
    email_from_name: '',
    email_from_email: '',
    email_secure: false
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState('company')

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    try {
      const response = await api.get('/settings')
      if (response.data.data.settings) {
        const backendSettings = response.data.data.settings
        
        // Map backend settings to frontend state structure
        setSettings(prev => ({
          ...prev,
          company_name: backendSettings.company_name?.value || '',
          company_address: backendSettings.company_address?.value || '',
          company_phone: backendSettings.company_contact?.value || '',
          company_email: backendSettings.company_email?.value || '',
          company_gstin: backendSettings.company_gst?.value || '',
          company_pan: backendSettings.company_pan?.value || '',
          tax_rate: parseFloat(backendSettings.cgst_rate?.value || 9) + parseFloat(backendSettings.sgst_rate?.value || 9),
          cgst_rate: parseFloat(backendSettings.cgst_rate?.value || 9),
          sgst_rate: parseFloat(backendSettings.sgst_rate?.value || 9),
          plan_change_charges: parseFloat(backendSettings.plan_change_charges?.value || 0),
          invoice_prefix: backendSettings.invoice_prefix?.value || 'INV',
          currency: backendSettings.currency?.value || 'INR',
          date_format: backendSettings.date_format?.value || 'DD/MM/YYYY',
          // Banking information
          bank_name: backendSettings.bank_name?.value || '',
          bank_account_number: backendSettings.bank_account_number?.value || '',
          bank_ifsc: backendSettings.bank_ifsc?.value || '',
          bank_branch: backendSettings.bank_branch?.value || '',
          // Authorized person information
          authorized_person_name: backendSettings.authorized_person_name?.value || '',
          authorized_person_designation: backendSettings.authorized_person_designation?.value || '',
          signature_path: backendSettings.signature_path?.value || '',
          stamp_path: backendSettings.stamp_path?.value || '',
          // Email settings
          email_host: backendSettings.email_host?.value || 'smtp.gmail.com',
          email_port: parseInt(backendSettings.email_port?.value) || 587,
          email_user: backendSettings.email_user?.value || '',
          email_password: backendSettings.email_password?.value || '',
          email_from_name: backendSettings.email_from_name?.value || '',
          email_from_email: backendSettings.email_from_email?.value || '',
          email_secure: backendSettings.email_secure?.value === 'true'
        }))
      }
    } catch (error) {
      toast.error('Failed to load settings')
      console.error('Settings error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // Map frontend settings to backend field names
      const backendSettings = {
        company_name: settings.company_name,
        company_address: settings.company_address,
        company_contact: settings.company_phone,
        company_email: settings.company_email,
        company_gst: settings.company_gstin,
        company_pan: settings.company_pan,
        cgst_rate: settings.cgst_rate || 9,
        sgst_rate: settings.sgst_rate || 9,
        plan_change_charges: settings.plan_change_charges || 0,
        invoice_prefix: settings.invoice_prefix,
        currency: settings.currency,
        date_format: settings.date_format,
        // Banking information
        bank_name: settings.bank_name,
        bank_account_number: settings.bank_account_number,
        bank_ifsc: settings.bank_ifsc,
        bank_branch: settings.bank_branch,
        // Authorized person information
        authorized_person_name: settings.authorized_person_name,
        authorized_person_designation: settings.authorized_person_designation,
        signature_path: settings.signature_path,
        stamp_path: settings.stamp_path,
        // Email settings
        email_host: settings.email_host,
        email_port: settings.email_port.toString(),
        email_user: settings.email_user,
        email_password: settings.email_password,
        email_from_name: settings.email_from_name,
        email_from_email: settings.email_from_email,
        email_secure: settings.email_secure.toString()
      }
      
      await api.put('/settings', { settings: backendSettings })
      toast.success('Settings saved successfully')
    } catch (error) {
      toast.error('Failed to save settings')
      console.error('Save error:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleInputChange = (field, value) => {
    setSettings(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const handleFileUpload = async (event, type) => {
    const file = event.target.files[0]
    if (!file) return

    // Validate file type
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg']
    if (!allowedTypes.includes(file.type)) {
      toast.error('Please upload only PNG, JPG, or JPEG files')
      return
    }

    // Validate file size (250KB)
    if (file.size > 250 * 1024) {
      toast.error('File size must be less than 250KB')
      return
    }

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await api.post(`/settings/upload/${type}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      if (response.data.success) {
        // Update the settings with the new file path
        handleInputChange(`${type}_path`, response.data.data.file_path)
        toast.success(`${type === 'signature' ? 'Signature' : 'Company stamp'} uploaded successfully`)
      }
    } catch (error) {
      toast.error(`Failed to upload ${type === 'signature' ? 'signature' : 'company stamp'}`)
      console.error('File upload error:', error)
    }
  }

  const tabs = [
    { id: 'company', label: 'Company Info', icon: FiMapPin },
    { id: 'billing', label: 'Billing & Tax', icon: FiCreditCard },
    { id: 'banking', label: 'Banking Details', icon: FiCreditCard },
    { id: 'invoice', label: 'Invoice Settings', icon: FiCreditCard },
    { id: 'notifications', label: 'Notifications', icon: FiMail },
    { id: 'email', label: 'Email Settings', icon: FiMail }
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-secondary-900">Settings</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="btn btn-primary"
        >
          {saving ? (
            <FiRefreshCw className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <FiSave className="w-4 h-4 mr-2" />
          )}
          Save Settings
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar */}
        <div className="lg:col-span-1">
          <div className="card">
            <div className="card-body p-0">
              <nav className="space-y-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center px-4 py-3 text-sm font-medium text-left rounded-none first:rounded-t-lg last:rounded-b-lg ${
                        activeTab === tab.id
                          ? 'bg-primary-50 text-primary-700 border-r-2 border-primary-500'
                          : 'text-secondary-600 hover:text-secondary-900 hover:bg-secondary-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 mr-3" />
                      {tab.label}
                    </button>
                  )
                })}
              </nav>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="lg:col-span-3">
          <div className="card">
            <div className="card-body">
              {activeTab === 'company' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold text-secondary-900">Company Information</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="form-label">Company Name</label>
                      <input
                        type="text"
                        value={settings.company_name}
                        onChange={(e) => handleInputChange('company_name', e.target.value)}
                        className="form-input"
                        placeholder="Enter company name"
                      />
                    </div>
                    <div>
                      <label className="form-label">Email</label>
                      <input
                        type="email"
                        value={settings.company_email}
                        onChange={(e) => handleInputChange('company_email', e.target.value)}
                        className="form-input"
                        placeholder="company@example.com"
                      />
                    </div>
                    <div>
                      <label className="form-label">Phone</label>
                      <input
                        type="tel"
                        value={settings.company_phone}
                        onChange={(e) => handleInputChange('company_phone', e.target.value)}
                        className="form-input"
                        placeholder="+91 9876543210"
                      />
                    </div>
                    <div>
                      <label className="form-label">GSTIN</label>
                      <input
                        type="text"
                        value={settings.company_gstin}
                        onChange={(e) => handleInputChange('company_gstin', e.target.value)}
                        className="form-input"
                        placeholder="22AAAAA0000A1Z5"
                      />
                    </div>
                    <div>
                      <label className="form-label">PAN Number</label>
                      <input
                        type="text"
                        value={settings.company_pan}
                        onChange={(e) => handleInputChange('company_pan', e.target.value)}
                        className="form-input"
                        placeholder="AAAAA0000A"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="form-label">Address</label>
                      <textarea
                        value={settings.company_address}
                        onChange={(e) => handleInputChange('company_address', e.target.value)}
                        className="form-input"
                        rows="3"
                        placeholder="Enter complete address"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'billing' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold text-secondary-900">Billing & Tax Settings</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="form-label">Default Tax Rate (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={settings.tax_rate}
                        onChange={(e) => handleInputChange('tax_rate', parseFloat(e.target.value))}
                        className="form-input"
                      />
                    </div>
                    <div>
                      <label className="form-label">Currency</label>
                      <select
                        value={settings.currency}
                        onChange={(e) => handleInputChange('currency', e.target.value)}
                        className="form-input"
                      >
                        <option value="INR">Indian Rupee (₹)</option>
                        <option value="USD">US Dollar ($)</option>
                        <option value="EUR">Euro (€)</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Date Format</label>
                      <select
                        value={settings.date_format}
                        onChange={(e) => handleInputChange('date_format', e.target.value)}
                        className="form-input"
                      >
                        <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id="auto_invoice"
                          checked={settings.auto_invoice_generation}
                          onChange={(e) => handleInputChange('auto_invoice_generation', e.target.checked)}
                          className="form-checkbox"
                        />
                        <label htmlFor="auto_invoice" className="ml-2 text-sm text-secondary-700">
                          Automatically generate invoices for completed recharges
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'banking' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold text-secondary-900">Banking Details</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="form-label">Bank Name</label>
                      <input
                        type="text"
                        value={settings.bank_name}
                        onChange={(e) => handleInputChange('bank_name', e.target.value)}
                        className="form-input"
                        placeholder="e.g., State Bank of India"
                      />
                    </div>
                    <div>
                      <label className="form-label">Bank Account Number</label>
                      <input
                        type="text"
                        value={settings.bank_account_number}
                        onChange={(e) => handleInputChange('bank_account_number', e.target.value)}
                        className="form-input"
                        placeholder="Account Number"
                      />
                    </div>
                    <div>
                      <label className="form-label">IFSC Code</label>
                      <input
                        type="text"
                        value={settings.bank_ifsc}
                        onChange={(e) => handleInputChange('bank_ifsc', e.target.value)}
                        className="form-input"
                        placeholder="e.g., SBIN0001234"
                      />
                    </div>
                    <div>
                      <label className="form-label">Bank Branch</label>
                      <input
                        type="text"
                        value={settings.bank_branch}
                        onChange={(e) => handleInputChange('bank_branch', e.target.value)}
                        className="form-input"
                        placeholder="Branch Name"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'invoice' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold text-secondary-900">Invoice Settings & Authorized Signatory</h2>
                  
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-md font-medium text-secondary-900 mb-4">Invoice Prefix</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="form-label">Invoice Prefix</label>
                          <input
                            type="text"
                            value={settings.invoice_prefix}
                            onChange={(e) => handleInputChange('invoice_prefix', e.target.value)}
                            className="form-input"
                            placeholder="AKC"
                          />
                          <p className="text-sm text-gray-500 mt-1">
                            This prefix will be used in invoice numbers (e.g., AKC-202507-001)
                          </p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-md font-medium text-secondary-900 mb-4">Authorized Person Details</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="form-label">Authorized Person Name</label>
                          <input
                            type="text"
                            value={settings.authorized_person_name}
                            onChange={(e) => handleInputChange('authorized_person_name', e.target.value)}
                            className="form-input"
                            placeholder="Full Name"
                          />
                        </div>
                        <div>
                          <label className="form-label">Designation</label>
                          <input
                            type="text"
                            value={settings.authorized_person_designation}
                            onChange={(e) => handleInputChange('authorized_person_designation', e.target.value)}
                            className="form-input"
                            placeholder="e.g., Manager, Director"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-md font-medium text-secondary-900 mb-4">Upload Documents</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="form-label">Authorized Person Signature</label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleFileUpload(e, 'signature')}
                            className="form-input"
                          />
                          {settings.signature_path && (
                            <p className="text-sm text-green-600 mt-1">✓ Signature uploaded</p>
                          )}
                          <p className="text-sm text-gray-500 mt-1">
                            Upload a clear image of the signature (PNG, JPG, JPEG)
                          </p>
                        </div>
                        <div>
                          <label className="form-label">Company Stamp</label>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleFileUpload(e, 'stamp')}
                            className="form-input"
                          />
                          {settings.stamp_path && (
                            <p className="text-sm text-green-600 mt-1">✓ Company stamp uploaded</p>
                          )}
                          <p className="text-sm text-gray-500 mt-1">
                            Upload company seal/stamp image (PNG, JPG, JPEG)
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold text-secondary-900">Notification Settings</h2>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium text-secondary-900">Email Notifications</label>
                        <p className="text-sm text-secondary-500">Receive email notifications for important events</p>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.email_notifications}
                          onChange={(e) => handleInputChange('email_notifications', e.target.checked)}
                        />
                        <span className="slider"></span>
                      </label>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium text-secondary-900">SMS Notifications</label>
                        <p className="text-sm text-secondary-500">Receive SMS notifications for critical alerts</p>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={settings.sms_notifications}
                          onChange={(e) => handleInputChange('sms_notifications', e.target.checked)}
                        />
                        <span className="slider"></span>
                      </label>
                    </div>
                    <div>
                      <label className="form-label">Reminder Days Before Expiry</label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={settings.reminder_days}
                        onChange={(e) => handleInputChange('reminder_days', parseInt(e.target.value))}
                        className="form-input w-32"
                      />
                      <p className="text-sm text-secondary-500 mt-1">
                        Send reminders this many days before plan expiry
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'email' && (
                <div className="space-y-6">
                  <h2 className="text-lg font-semibold text-secondary-900">Email Configuration</h2>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                    <div className="flex">
                      <FiMail className="h-5 w-5 text-blue-500 mt-0.5" />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-blue-800">Email Service Setup</h3>
                        <p className="text-sm text-blue-700 mt-1">
                          Configure SMTP settings to send invoices via email. For Gmail, use an App Password instead of your regular password.
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="form-label">SMTP Host *</label>
                      <input
                        type="text"
                        value={settings.email_host}
                        onChange={(e) => handleInputChange('email_host', e.target.value)}
                        className="form-input"
                        placeholder="smtp.gmail.com"
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="form-label">SMTP Port *</label>
                      <input
                        type="number"
                        value={settings.email_port}
                        onChange={(e) => handleInputChange('email_port', parseInt(e.target.value))}
                        className="form-input"
                        placeholder="587"
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="form-label">Email Username *</label>
                      <input
                        type="email"
                        value={settings.email_user}
                        onChange={(e) => handleInputChange('email_user', e.target.value)}
                        className="form-input"
                        placeholder="akchayaaa@gmail.com"
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="form-label">Email Password *</label>
                      <input
                        type="password"
                        value={settings.email_password}
                        onChange={(e) => handleInputChange('email_password', e.target.value)}
                        className="form-input"
                        placeholder="App password or email password"
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="form-label">From Name</label>
                      <input
                        type="text"
                        value={settings.email_from_name}
                        onChange={(e) => handleInputChange('email_from_name', e.target.value)}
                        className="form-input"
                        placeholder="AKCHAYAA AGENCIES"
                      />
                    </div>
                    
                    <div>
                      <label className="form-label">From Email Address</label>
                      <input
                        type="email"
                        value={settings.email_from_email}
                        onChange={(e) => handleInputChange('email_from_email', e.target.value)}
                        className="form-input"
                        placeholder="akchayaaa@gmail.com"
                      />
                    </div>
                  </div>
                  
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="email_secure"
                      checked={settings.email_secure}
                      onChange={(e) => handleInputChange('email_secure', e.target.checked)}
                      className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                    />
                    <label htmlFor="email_secure" className="ml-2 block text-sm text-gray-900">
                      Use secure connection (SSL/TLS)
                    </label>
                  </div>
                  
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex">
                      <svg className="h-5 w-5 text-yellow-500 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-yellow-800">Gmail Setup Instructions</h3>
                        <p className="text-sm text-yellow-700 mt-1">
                          For Gmail: Enable 2-factor authentication and generate an App Password. Use the App Password in the password field above.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-8 flex justify-end">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Settings
