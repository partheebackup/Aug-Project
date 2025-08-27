import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { FiPlus, FiEdit, FiTrash2, FiSearch } from 'react-icons/fi'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const Plans = () => {
  const [plans, setPlans] = useState([])
  const [filteredPlans, setFilteredPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [editingPlan, setEditingPlan] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  
  const [formData, setFormData] = useState({
    plan_name: '',
    operator: '',
    category: 'Base Plan',
    price: '',
    validity_days: '',
    data_limit: '',
    talk_time: '',
    sms_count: '',
    description: '',
    status: 'active'
  })

  useEffect(() => {
    fetchPlans()
  }, [])

  useEffect(() => {
    filterPlans()
  }, [plans, searchTerm, categoryFilter, statusFilter])

  const fetchPlans = async () => {
    try {
      const response = await api.get('/plans')
      const plansData = response.data.data.plans || []
      setPlans(plansData)
    } catch (error) {
      toast.error('Failed to load plans')
      console.error('Plans error:', error)
    } finally {
      setLoading(false)
    }
  }

  const filterPlans = () => {
    let filtered = [...plans]

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(plan =>
        plan.plan_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        plan.operator.toLowerCase().includes(searchTerm.toLowerCase()) ||
        plan.description?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(plan => plan.category === categoryFilter)
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(plan => plan.status === statusFilter)
    }

    setFilteredPlans(filtered)
  }

  const handleAddPlan = () => {
    setEditingPlan(null)
    setFormData({
      plan_name: '',
      operator: '',
      category: 'Base Plan',
      price: '',
      validity_days: '',
      data_limit: '',
      talk_time: '',
      sms_count: '',
      description: '',
      status: 'active'
    })
    setShowForm(true)
  }

  const handleEditPlan = (plan) => {
    setEditingPlan(plan)
    setFormData({
      plan_name: plan.plan_name || '',
      operator: plan.operator || '',
      category: plan.category || 'Base Plan',
      price: plan.price || '',
      validity_days: plan.validity_days || '',
      data_limit: plan.data_limit || '',
      talk_time: plan.talk_time || '',
      sms_count: plan.sms_count || '',
      description: plan.description || '',
      status: plan.status || 'active'
    })
    setShowForm(true)
  }

  const togglePlanStatus = async (planId, currentStatus) => {
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active'
      await api.put(`/plans/${planId}`, { status: newStatus })
      toast.success(`Plan ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`)
      fetchPlans()
    } catch (error) {
      toast.error('Failed to update plan status')
      console.error('Error:', error)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      // Process form data to handle empty values properly
      const processedData = {
        ...formData,
        price: parseFloat(formData.price) || 0,
        validity_days: formData.validity_days ? parseInt(formData.validity_days) : null,
        talk_time: formData.talk_time ? parseFloat(formData.talk_time) : null,
        sms_count: formData.sms_count ? parseInt(formData.sms_count) : null,
        data_limit: formData.data_limit.trim() || null,
        description: formData.description.trim() || null
      }

      if (editingPlan) {
        await api.put(`/plans/${editingPlan.id}`, processedData)
        toast.success('Plan updated successfully')
      } else {
        await api.post('/plans', processedData)
        toast.success('Plan created successfully')
      }
      setShowForm(false)
      fetchPlans()
    } catch (error) {
      toast.error(`Failed to ${editingPlan ? 'update' : 'create'} plan`)
      console.error('Error:', error)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (planId, planName) => {
    if (window.confirm(`Are you sure you want to delete the plan "${planName}"?`)) {
      try {
        await api.delete(`/plans/${planId}`)
        toast.success('Plan deleted successfully')
        fetchPlans()
      } catch (error) {
        toast.error('Failed to delete plan')
        console.error('Error:', error)
      }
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
        <h1 className="text-2xl font-bold text-secondary-900">Plans</h1>
        <button onClick={handleAddPlan} className="btn btn-primary">
          <FiPlus className="w-4 h-4 mr-2" />
          Add Plan
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="form-label">Search</label>
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400 w-4 h-4" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search plans..."
                  className="form-input pl-10"
                />
              </div>
            </div>
            <div>
              <label className="form-label">Category</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="form-input"
              >
                <option value="all">All Categories</option>
                <option value="Base Plan">Base Plan</option>
                <option value="Add-on">Add-on</option>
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
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Plan Form */}
      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-secondary-900">
              {editingPlan ? 'Edit Plan' : 'Add New Plan'}
            </h2>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Plan Name *</label>
                  <input
                    type="text"
                    value={formData.plan_name}
                    onChange={(e) => setFormData({ ...formData, plan_name: e.target.value })}
                    className="form-input"
                    required
                  />
                </div>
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
                  <label className="form-label">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="form-input"
                    required
                  >
                    <option value="Base Plan">Base Plan</option>
                    <option value="Add-on">Add-on</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Price *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="form-input"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="form-label">Validity (Days) *</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.validity_days}
                    onChange={(e) => setFormData({ ...formData, validity_days: e.target.value })}
                    className="form-input"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Data Limit</label>
                  <input
                    type="text"
                    value={formData.data_limit}
                    onChange={(e) => setFormData({ ...formData, data_limit: e.target.value })}
                    className="form-input"
                    placeholder="e.g., 2GB/day"
                  />
                </div>
                <div>
                  <label className="form-label">Talk Time</label>
                  <input
                    type="text"
                    value={formData.talk_time}
                    onChange={(e) => setFormData({ ...formData, talk_time: e.target.value })}
                    className="form-input"
                    placeholder="e.g., Unlimited"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">SMS Count</label>
                  <input
                    type="text"
                    value={formData.sms_count}
                    onChange={(e) => setFormData({ ...formData, sms_count: e.target.value })}
                    className="form-input"
                    placeholder="e.g., 100/day"
                  />
                </div>
                <div>
                  <label className="form-label">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="form-input"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="form-input"
                  placeholder="Plan description..."
                />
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
                  {submitting ? 'Saving...' : (editingPlan ? 'Update Plan' : 'Add Plan')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Plans Table */}
      <div className="card">
        <div className="card-body p-0">
          {filteredPlans.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-secondary-500">
                {searchTerm || categoryFilter !== 'all' || statusFilter !== 'all' 
                  ? 'No plans match your filters' 
                  : 'No plans found'
                }
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th className="table-cell font-medium text-secondary-900">Plan Name</th>
                    <th className="table-cell font-medium text-secondary-900">Operator</th>
                    <th className="table-cell font-medium text-secondary-900">Category</th>
                    <th className="table-cell font-medium text-secondary-900">Price</th>
                    <th className="table-cell font-medium text-secondary-900">Validity</th>
                    <th className="table-cell font-medium text-secondary-900">Data Limit</th>
                    <th className="table-cell font-medium text-secondary-900">Status</th>
                    <th className="table-cell font-medium text-secondary-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-200">
                  {filteredPlans.map((plan) => (
                    <tr key={plan.id} className="table-row">
                      <td className="table-cell font-medium text-secondary-900">
                        {plan.plan_name}
                      </td>
                      <td className="table-cell">{plan.operator}</td>
                      <td className="table-cell">
                        <span className={`status-badge ${
                          plan.category === 'Base Plan' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-purple-100 text-purple-800'
                        }`}>
                          {plan.category}
                        </span>
                      </td>
                      <td className="table-cell font-medium">₹{plan.price}</td>
                      <td className="table-cell">{plan.validity_days} days</td>
                      <td className="table-cell">{plan.data_limit || '-'}</td>
                      <td className="table-cell">
                        <button
                          onClick={() => togglePlanStatus(plan.id, plan.status)}
                          className={`status-badge cursor-pointer transition-colors ${
                            plan.status === 'active' ? 'status-active hover:bg-green-200' : 'status-inactive hover:bg-red-200'
                          }`}
                        >
                          {plan.status}
                        </button>
                      </td>
                      <td className="table-cell">
                        <div className="flex space-x-2">
                          <button 
                            onClick={() => handleEditPlan(plan)}
                            className="text-primary-600 hover:text-primary-900"
                            title="Edit plan"
                          >
                            <FiEdit className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(plan.id, plan.plan_name)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete plan"
                          >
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

export default Plans
