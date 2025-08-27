import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { FiEdit, FiTrash2, FiTag } from 'react-icons/fi'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const Addons = () => {
  const [clients, setClients] = useState([])
  const [mobileNumbers, setMobileNumbers] = useState([])
  const [clientMobileNumbers, setClientMobileNumbers] = useState([])
  const [filteredMobileNumbers, setFilteredMobileNumbers] = useState([])
  const [addonPlans, setAddonPlans] = useState([])
  const [recentRecharges, setRecentRecharges] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [mobileSearchTerm, setMobileSearchTerm] = useState('')
  const [showMobileDropdown, setShowMobileDropdown] = useState(false)
  
  const [formData, setFormData] = useState({
    client_id: '',
    mobile_number_id: '',
    mobile_number_display: '',
    addon_plan_id: '',
    amount: '',
    recharge_date: new Date().toISOString().slice(0, 16),
    notes: ''
  })

  useEffect(() => {
    fetchInitialData()
  }, [])

  const fetchInitialData = async () => {
    try {
      const [rechargesRes, clientsRes, mobileRes, plansRes] = await Promise.all([
        api.get('/addons'),
        api.get('/clients'),
        api.get('/mobile-numbers'),
        api.get('/plans?category=Add-on')
      ])
      
      setRecentRecharges(rechargesRes.data.data.addon_recharges || [])
      setClients(clientsRes.data.data.clients || [])
      setMobileNumbers(mobileRes.data.data.mobile_numbers || [])
      setAddonPlans(plansRes.data.data.plans?.filter(plan => plan.category === 'Add-on') || [])
    } catch (error) {
      toast.error('Failed to load data')
      console.error('Error:', error)
    } finally {
      setLoading(false)
    }
  }

  // Fetch mobile numbers for selected client
  const fetchClientMobileNumbers = async (clientId) => {
    if (!clientId) {
      setClientMobileNumbers([])
      setFilteredMobileNumbers([])
      return
    }
    
    try {
      const response = await api.get(`/mobile-numbers?client_id=${clientId}&limit=1000`)
      const mobileNumbers = response.data.data.mobile_numbers || []
      setClientMobileNumbers(mobileNumbers)
      setFilteredMobileNumbers(mobileNumbers)
    } catch (error) {
      console.error('Error fetching mobile numbers:', error)
      toast.error('Failed to load mobile numbers')
      setClientMobileNumbers([])
      setFilteredMobileNumbers([])
    }
  }

  // Handle client selection
  const handleClientChange = (clientId) => {
    setFormData(prev => ({ 
      ...prev, 
      client_id: clientId, 
      mobile_number_id: '',
      mobile_number_display: ''
    }))
    setMobileSearchTerm('')
    setShowMobileDropdown(false)
    fetchClientMobileNumbers(clientId)
  }

  // Handle mobile number search
  const handleMobileSearch = (searchTerm) => {
    setMobileSearchTerm(searchTerm)
    if (!searchTerm.trim()) {
      setFilteredMobileNumbers(clientMobileNumbers)
      setShowMobileDropdown(false)
    } else {
      const filtered = clientMobileNumbers.filter(mobile => 
        mobile.mobile_number.includes(searchTerm) ||
        mobile.operator.toLowerCase().includes(searchTerm.toLowerCase())
      )
      setFilteredMobileNumbers(filtered)
      setShowMobileDropdown(filtered.length > 0)
    }
  }

  // Handle mobile number selection
  const handleMobileSelect = (mobile) => {
    setFormData(prev => ({
      ...prev,
      mobile_number_id: mobile.id,
      mobile_number_display: `${mobile.mobile_number} (${mobile.operator})`
    }))
    setMobileSearchTerm(`${mobile.mobile_number} (${mobile.operator})`)
    setShowMobileDropdown(false)
  }
  
  const selectedPlan = addonPlans.find(plan => plan.id === parseInt(formData.addon_plan_id))
  
  // Update amount when plan is selected
  useEffect(() => {
    if (selectedPlan && !formData.amount) {
      setFormData(prev => ({ ...prev, amount: selectedPlan.price.toString() }))
    }
  }, [selectedPlan, formData.amount])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.mobile-search-container')) {
        setShowMobileDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      await api.post('/addons', formData)
      toast.success('Add-on recharge added successfully')
      setFormData({
        client_id: '',
        mobile_number_id: '',
        mobile_number_display: '',
        addon_plan_id: '',
        amount: '',
        recharge_date: new Date().toISOString().slice(0, 16),
        notes: ''
      })
      setMobileSearchTerm('')
      setShowMobileDropdown(false)
      setClientMobileNumbers([])
      setFilteredMobileNumbers([])
      fetchInitialData()
    } catch (error) {
      toast.error('Failed to add add-on recharge')
      console.error('Error:', error)
    } finally {
      setSubmitting(false)
    }
  }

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
        <h1 className="text-2xl font-bold text-secondary-900">Add-on Recharge Entry</h1>
      </div>

      {/* Add-on Recharge Entry Form */}
      <div className="card">
        <div className="card-header">
          <h2 className="text-lg font-semibold text-secondary-900">Create Add-on Recharge</h2>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Client Selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="form-label">Client *</label>
                <select
                  value={formData.client_id}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className="form-input"
                  required
                >
                  <option value="">Select Client</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>
                      {client.client_name} - {client.email}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mobile Number Search */}
              <div className="relative mobile-search-container">
                <label className="form-label">Mobile Number *</label>
                <input
                  type="text"
                  value={mobileSearchTerm}
                  onChange={(e) => handleMobileSearch(e.target.value)}
                  onFocus={() => {
                    if (formData.client_id && !mobileSearchTerm.trim()) {
                      setShowMobileDropdown(clientMobileNumbers.length > 0)
                    } else {
                      setShowMobileDropdown(filteredMobileNumbers.length > 0)
                    }
                  }}
                  placeholder={formData.client_id ? "Search mobile number..." : "Select a client first"}
                  className="form-input"
                  disabled={!formData.client_id}
                  required
                />
                {showMobileDropdown && filteredMobileNumbers.length > 0 && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-secondary-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
                    {filteredMobileNumbers.map(mobile => (
                      <button
                        key={mobile.id}
                        type="button"
                        onClick={() => handleMobileSelect(mobile)}
                        className="w-full px-3 py-2 text-left hover:bg-secondary-50 focus:bg-secondary-50 focus:outline-none border-b border-secondary-100 last:border-b-0"
                      >
                        <div className="font-medium">{mobile.mobile_number}</div>
                        <div className="text-sm text-secondary-500">
                          {mobile.operator} | {mobile.client_name}
                          {mobile.plan_name && ` | Current: ${mobile.plan_name}`}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {formData.client_id && clientMobileNumbers.length === 0 && (
                  <p className="text-sm text-secondary-500 mt-1">No active mobile numbers found for this client</p>
                )}
                {formData.client_id && mobileSearchTerm && filteredMobileNumbers.length === 0 && clientMobileNumbers.length > 0 && (
                  <p className="text-sm text-secondary-500 mt-1">No mobile numbers match your search</p>
                )}
              </div>
            </div>

            {/* Add-on Plan Selection */}
            <div>
              <label className="form-label">Add-on Plan *</label>
              <select
                value={formData.addon_plan_id}
                onChange={(e) => setFormData({ ...formData, addon_plan_id: e.target.value })}
                className="form-input"
                required
              >
                <option value="">Select Add-on Plan</option>
                {addonPlans.map(plan => (
                  <option key={plan.id} value={plan.id}>
                    {plan.plan_name} - ₹{plan.price} ({plan.operator}) - {plan.validity_days} days
                  </option>
                ))}
              </select>
              {addonPlans.length === 0 && (
                <p className="text-sm text-secondary-500 mt-1">No add-on plans available</p>
              )}
            </div>

            {/* Selected Plan Details */}
            {selectedPlan && (
              <div className="bg-secondary-50 p-4 rounded-lg">
                <h3 className="text-sm font-medium text-secondary-900 mb-2">Plan Details</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-secondary-600">Price:</span>
                    <span className="font-medium text-secondary-900 ml-1">₹{selectedPlan.price}</span>
                  </div>
                  <div>
                    <span className="text-secondary-600">Validity:</span>
                    <span className="font-medium text-secondary-900 ml-1">{selectedPlan.validity_days} days</span>
                  </div>
                  {selectedPlan.data_limit && (
                    <div>
                      <span className="text-secondary-600">Data:</span>
                      <span className="font-medium text-secondary-900 ml-1">{selectedPlan.data_limit}</span>
                    </div>
                  )}
                  {selectedPlan.talk_time && (
                    <div>
                      <span className="text-secondary-600">Talk Time:</span>
                      <span className="font-medium text-secondary-900 ml-1">{selectedPlan.talk_time}</span>
                    </div>
                  )}
                </div>
                {selectedPlan.description && (
                  <p className="text-sm text-secondary-600 mt-2">{selectedPlan.description}</p>
                )}
              </div>
            )}

            {/* Amount */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="form-label">Amount *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  className="form-input"
                  placeholder="Enter amount"
                  required
                />
              </div>

              <div>
                <label className="form-label">Recharge Date *</label>
                <input
                  type="datetime-local"
                  value={formData.recharge_date}
                  onChange={(e) => setFormData({ ...formData, recharge_date: e.target.value })}
                  className="form-input"
                  required
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="form-label">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
                className="form-input"
                placeholder="Optional notes about this add-on recharge"
              />
            </div>

            {/* Submit Button */}
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setFormData({
                    client_id: '',
                    mobile_number_id: '',
                    mobile_number_display: '',
                    addon_plan_id: '',
                    amount: '',
                    recharge_date: new Date().toISOString().slice(0, 16),
                    notes: ''
                  })
                  setMobileSearchTerm('')
                  setShowMobileDropdown(false)
                  setClientMobileNumbers([])
                  setFilteredMobileNumbers([])
                }}
                className="btn btn-secondary"
                disabled={submitting}
              >
                Reset
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Processing...' : 'Add Recharge'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Recent Add-on Recharges */}
      <div className="card">
        <div className="card-header">
          <h2 className="text-lg font-semibold text-secondary-900">Recent Add-on Recharges</h2>
        </div>
        <div className="card-body p-0">
          {recentRecharges.length === 0 ? (
            <div className="text-center py-12">
              <FiTag className="mx-auto h-12 w-12 text-secondary-400" />
              <h3 className="mt-2 text-sm font-medium text-secondary-900">No add-on recharges yet</h3>
              <p className="mt-1 text-sm text-secondary-500">Add-on recharges will appear here once created.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th className="table-cell font-medium text-secondary-900">Date</th>
                    <th className="table-cell font-medium text-secondary-900">Client</th>
                    <th className="table-cell font-medium text-secondary-900">Mobile Number</th>
                    <th className="table-cell font-medium text-secondary-900">Add-on Plan</th>
                    <th className="table-cell font-medium text-secondary-900">Amount</th>
                    <th className="table-cell font-medium text-secondary-900">Notes</th>
                    <th className="table-cell font-medium text-secondary-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-200">
                  {recentRecharges.map((recharge) => (
                    <tr key={recharge.id} className="table-row">
                      <td className="table-cell">
                        {new Date(recharge.recharge_date).toLocaleDateString()}
                      </td>
                      <td className="table-cell font-medium">
                        {recharge.client_name}
                      </td>
                      <td className="table-cell">
                        {recharge.mobile_number}
                      </td>
                      <td className="table-cell">
                        <div>
                          <div className="font-medium">{recharge.addon_name}</div>
                          <div className="text-sm text-secondary-500">₹{recharge.addon_price}</div>
                        </div>
                      </td>
                      <td className="table-cell font-medium">
                        ₹{recharge.total_amount}
                      </td>
                      <td className="table-cell">
                        {recharge.notes || '-'}
                      </td>
                      <td className="table-cell">
                        <div className="flex space-x-2">
                          <button className="text-primary-600 hover:text-primary-900">
                            <FiEdit className="w-4 h-4" />
                          </button>
                          <button className="text-red-600 hover:text-red-900">
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Addons
