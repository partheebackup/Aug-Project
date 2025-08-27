import React, { useState, useEffect } from 'react'
import { FiSearch, FiPlus, FiEdit, FiTrash2 } from 'react-icons/fi'
import { toast } from 'react-toastify'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const MobileNumbers = () => {
  const [mobileNumbers, setMobileNumbers] = useState([])
  const [clients, setClients] = useState([])
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingMobile, setEditingMobile] = useState(null)
  
  // Form data
  const [formData, setFormData] = useState({
    mobile_number: '',
    client_id: '',
    operator: '',
    current_plan_id: '',
    plan_expiry_date: '',
    status: 'active'
  })

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [clientFilter, setClientFilter] = useState('all')
  const [operatorFilter, setOperatorFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const operators = ['Airtel', 'Jio', 'Vi', 'BSNL']

  // Filter mobile numbers based on search and filters
  const filteredMobileNumbers = mobileNumbers.filter(number => {
    const matchesSearch = number.mobile_number.includes(searchTerm) ||
                         (number.client_name || '').toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesClient = clientFilter === 'all' || number.client_id?.toString() === clientFilter
    const matchesOperator = operatorFilter === 'all' || number.operator === operatorFilter
    const matchesStatus = statusFilter === 'all' || number.status === statusFilter

    return matchesSearch && matchesClient && matchesOperator && matchesStatus
  })

  useEffect(() => {
    fetchMobileNumbers()
    fetchClients()
    fetchPlans()
  }, [])

  const fetchMobileNumbers = async () => {
    try {
      const response = await api.get('/mobile-numbers')
      setMobileNumbers(response.data.data.mobile_numbers || [])
    } catch (error) {
      toast.error('Failed to load mobile numbers')
      console.error('Mobile numbers error:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchClients = async () => {
    try {
      const response = await api.get('/clients')
      setClients(response.data.data.clients || [])
    } catch (error) {
      console.error('Clients error:', error)
    }
  }

  const fetchPlans = async () => {
    try {
      const response = await api.get('/plans')
      setPlans(response.data.data.plans || [])
    } catch (error) {
      console.error('Plans error:', error)
    }
  }

  const handleAddMobile = () => {
    setEditingMobile(null)
    setFormData({
      mobile_number: '',
      client_id: '',
      operator: '',
      current_plan_id: '',
      plan_expiry_date: '',
      status: 'active'
    })
    setShowForm(true)
  }

  const handleEditMobile = (mobile) => {
    setEditingMobile(mobile)
    setFormData({
      mobile_number: mobile.mobile_number,
      client_id: mobile.client_id?.toString() || '',
      operator: mobile.operator || '',
      current_plan_id: mobile.current_plan_id?.toString() || '',
      plan_expiry_date: mobile.plan_expiry_date ? mobile.plan_expiry_date.split('T')[0] : '',
      status: mobile.status || 'active'
    })
    setShowForm(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      // Validate mobile number
      if (!/^\d{10}$/.test(formData.mobile_number)) {
        toast.error('Please enter a valid 10-digit mobile number')
        return
      }

      const submitData = {
        ...formData,
        client_id: formData.client_id ? parseInt(formData.client_id) : null,
        current_plan_id: formData.current_plan_id ? parseInt(formData.current_plan_id) : null,
        plan_expiry_date: formData.plan_expiry_date || null
      }

      if (editingMobile) {
        await api.put(`/mobile-numbers/${editingMobile.id}`, submitData)
        toast.success('Mobile number updated successfully')
      } else {
        await api.post('/mobile-numbers', submitData)
        toast.success('Mobile number added successfully')
      }

      setShowForm(false)
      fetchMobileNumbers()
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to save mobile number'
      toast.error(message)
      console.error('Submit error:', error)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id, mobileNumber) => {
    if (!window.confirm(`Are you sure you want to delete mobile number ${mobileNumber}?`)) {
      return
    }

    try {
      await api.delete(`/mobile-numbers/${id}`)
      toast.success('Mobile number deleted successfully')
      fetchMobileNumbers()
    } catch (error) {
      const message = error.response?.data?.message || 'Failed to delete mobile number'
      toast.error(message)
    }
  }

  const formatDate = (date) => {
    if (!date) return '-'
    return new Date(date).toLocaleDateString('en-IN')
  }

  const getExpiryStatus = (expiryDate) => {
    if (!expiryDate) return { status: 'No Plan', color: 'gray' }
    
    const today = new Date()
    const expiry = new Date(expiryDate)
    const diffTime = expiry - today
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays < 0) return { status: 'Expired', color: 'red' }
    if (diffDays === 0) return { status: 'Expires Today', color: 'orange' }
    if (diffDays === 1) return { status: '1 day', color: 'orange' }
    if (diffDays <= 3) return { status: `${diffDays} days`, color: 'yellow' }
    if (diffDays <= 7) return { status: `${diffDays} days`, color: 'blue' }
    return { status: `${diffDays} days`, color: 'green' }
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
        <h1 className="text-2xl font-bold text-secondary-900">Mobile Numbers</h1>
        <button onClick={handleAddMobile} className="btn btn-primary">
          <FiPlus className="w-4 h-4 mr-2" />
          Add Mobile Number
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="form-label">Search</label>
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400 w-4 h-4" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search mobile numbers..."
                  className="form-input pl-10"
                />
              </div>
            </div>
            <div>
              <label className="form-label">Client</label>
              <select
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
                className="form-input"
              >
                <option value="all">All Clients</option>
                {clients.map(client => (
                  <option key={client.id} value={client.id}>
                    {client.client_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Operator</label>
              <select
                value={operatorFilter}
                onChange={(e) => setOperatorFilter(e.target.value)}
                className="form-input"
              >
                <option value="all">All Operators</option>
                {operators.map(operator => (
                  <option key={operator} value={operator}>
                    {operator}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="form-input"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="overdue">Overdue</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Mobile Number Form */}
      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-secondary-900">
              {editingMobile ? 'Edit Mobile Number' : 'Add New Mobile Number'}
            </h2>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Mobile Number *</label>
                  <input
                    type="tel"
                    value={formData.mobile_number}
                    onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })}
                    className="form-input"
                    placeholder="Enter 10-digit mobile number"
                    maxLength="10"
                    pattern="[0-9]{10}"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Client *</label>
                  <select
                    value={formData.client_id}
                    onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
                    className="form-input"
                    required
                  >
                    <option value="">Select Client</option>
                    {clients.map(client => (
                      <option key={client.id} value={client.id}>
                        {client.client_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Operator *</label>
                  <select
                    value={formData.operator}
                    onChange={(e) => setFormData({ ...formData, operator: e.target.value })}
                    className="form-input"
                    required
                  >
                    <option value="">Select Operator</option>
                    <option value="Airtel">Airtel</option>
                    <option value="Jio">Jio</option>
                    <option value="Vi">Vi</option>
                    <option value="BSNL">BSNL</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Current Plan</label>
                  <select
                    value={formData.current_plan_id}
                    onChange={(e) => setFormData({ ...formData, current_plan_id: e.target.value })}
                    className="form-input"
                  >
                    <option value="">No Plan Selected</option>
                    {plans.filter(plan => plan.operator === formData.operator).map(plan => (
                      <option key={plan.id} value={plan.id}>
                        {plan.plan_name} - ₹{plan.price} ({plan.validity_days} days)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Plan Expiry Date</label>
                  <input
                    type="date"
                    value={formData.plan_expiry_date}
                    onChange={(e) => setFormData({ ...formData, plan_expiry_date: e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="form-input"
                  >
                    <option value="active">Active</option>
                    <option value="overdue">Overdue</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn btn-secondary"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : (editingMobile ? 'Update Mobile Number' : 'Add Mobile Number')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Numbers Table */}
      <div className="card">
        <div className="card-body p-0">
          {filteredMobileNumbers.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-secondary-500">
                {searchTerm || clientFilter !== 'all' || statusFilter !== 'all' || operatorFilter !== 'all'
                  ? 'No mobile numbers match your filters'
                  : 'No mobile numbers found'
                }
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th className="table-cell font-medium text-secondary-900">Mobile Number</th>
                    <th className="table-cell font-medium text-secondary-900">Client</th>
                    <th className="table-cell font-medium text-secondary-900">Operator</th>
                    <th className="table-cell font-medium text-secondary-900">Current Plan</th>
                    <th className="table-cell font-medium text-secondary-900">Plan Expiry</th>
                    <th className="table-cell font-medium text-secondary-900">Status</th>
                    <th className="table-cell font-medium text-secondary-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-200">
                  {filteredMobileNumbers.map((number) => {
                    const expiryStatus = getExpiryStatus(number.plan_expiry_date)
                    return (
                      <tr key={number.id} className="table-row">
                        <td className="table-cell font-medium text-secondary-900">
                          {number.mobile_number}
                        </td>
                        <td className="table-cell">{number.client_name}</td>
                        <td className="table-cell">{number.operator}</td>
                        <td className="table-cell">
                          {number.plan_name ? (
                            <div>
                              <div className="font-medium">{number.plan_name}</div>
                              <div className="text-sm text-secondary-500">₹{number.plan_price}</div>
                            </div>
                          ) : (
                            <span className="text-secondary-500">No Plan</span>
                          )}
                        </td>
                        <td className="table-cell">
                          {number.plan_expiry_date ? (
                            <div>
                              <div className="font-medium">{formatDate(number.plan_expiry_date)}</div>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                expiryStatus.color === 'red' ? 'bg-red-100 text-red-800' :
                                expiryStatus.color === 'orange' ? 'bg-orange-100 text-orange-800' :
                                expiryStatus.color === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                                expiryStatus.color === 'blue' ? 'bg-blue-100 text-blue-800' :
                                expiryStatus.color === 'green' ? 'bg-green-100 text-green-800' :
                                'bg-gray-100 text-gray-800'
                              }`}>
                                {expiryStatus.status}
                              </span>
                            </div>
                          ) : (
                            <span className="text-secondary-500">-</span>
                          )}
                        </td>
                        <td className="table-cell">
                          <span className={`status-badge ${
                            number.status === 'active' ? 'status-active' :
                            number.status === 'overdue' ? 'bg-orange-100 text-orange-800' :
                            'status-inactive'
                          }`}>
                            {number.status}
                          </span>
                        </td>
                        <td className="table-cell">
                          <div className="flex space-x-2">
                            <button 
                              onClick={() => handleEditMobile(number)}
                              className="text-primary-600 hover:text-primary-900"
                              title="Edit mobile number"
                            >
                              <FiEdit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDelete(number.id, number.mobile_number)}
                              className="text-red-600 hover:text-red-900"
                              title="Delete mobile number"
                            >
                              <FiTrash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MobileNumbers
