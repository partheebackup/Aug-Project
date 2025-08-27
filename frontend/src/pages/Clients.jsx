import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { FiPlus, FiEdit, FiTrash2, FiSearch } from 'react-icons/fi'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const Clients = () => {
  const [clients, setClients] = useState([])
  const [filteredClients, setFilteredClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [editingClient, setEditingClient] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  
  const [formData, setFormData] = useState({
    client_name: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstin: '',
    billing_cycle: 'monthly',
    next_billing_month: '',
    status: 'active'
  })

  useEffect(() => {
    fetchClients()
  }, [])

  useEffect(() => {
    filterClients()
  }, [clients, searchTerm, statusFilter])

  const fetchClients = async () => {
    try {
      const response = await api.get('/clients')
      const clientsData = response.data.data.clients || []
      setClients(clientsData)
    } catch (error) {
      toast.error('Failed to load clients')
      console.error('Clients error:', error)
    } finally {
      setLoading(false)
    }
  }

  const filterClients = () => {
    let filtered = [...clients]

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(client =>
        client.client_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.contact_person?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.phone?.includes(searchTerm)
      )
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(client => client.status === statusFilter)
    }

    setFilteredClients(filtered)
  }

  const handleAddClient = () => {
    setEditingClient(null)
    setFormData({
      client_name: '',
      contact_person: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      gstin: '',
      billing_cycle: 'monthly',
      next_billing_month: '',
      status: 'active'
    })
    setShowForm(true)
  }

  const handleEditClient = (client) => {
    console.log('Editing client:', client)
    setEditingClient(client)
    const formDataToSet = {
      client_name: client.client_name || '',
      contact_person: client.contact_person || '',
      email: client.email || '',
      phone: client.phone || '',
      address: client.address || '',
      city: client.city || '',
      state: client.state || '',
      pincode: client.pincode || '',
      gstin: client.gstin || '',
      billing_cycle: client.billing_cycle || 'monthly',
      next_billing_month: client.next_billing_month ? client.next_billing_month.split('T')[0] : '',
      status: client.status || 'active'
    }
    console.log('Form data being set:', formDataToSet)
    setFormData(formDataToSet)
    setShowForm(true)
  }

  const toggleClientStatus = async (clientId, currentStatus) => {
    try {
      const newStatus = currentStatus === 'active' ? 'inactive' : 'active'
      await api.put(`/clients/${clientId}`, { status: newStatus })
      toast.success(`Client ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully`)
      fetchClients()
    } catch (error) {
      toast.error('Failed to update client status')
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
        client_name: formData.client_name.trim(),
        contact_person: formData.contact_person.trim() || null,
        email: formData.email.trim(),
        phone: formData.phone.trim() || null,
        address: formData.address.trim() || null
      }

      console.log('Form submission data:', processedData)

      if (editingClient) {
        await api.put(`/clients/${editingClient.id}`, processedData)
        toast.success('Client updated successfully')
      } else {
        await api.post('/clients', processedData)
        toast.success('Client created successfully')
      }
      setShowForm(false)
      fetchClients()
    } catch (error) {
      toast.error(`Failed to ${editingClient ? 'update' : 'create'} client`)
      console.error('Error:', error)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (clientId, clientName) => {
    if (window.confirm(`Are you sure you want to delete the client "${clientName}"?`)) {
      try {
        await api.delete(`/clients/${clientId}`)
        toast.success('Client deleted successfully')
        fetchClients()
      } catch (error) {
        toast.error('Failed to delete client')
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
        <h1 className="text-2xl font-bold text-secondary-900">Clients</h1>
        <button onClick={handleAddClient} className="btn btn-primary">
          <FiPlus className="w-4 h-4 mr-2" />
          Add Client
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-body">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="form-label">Search</label>
              <div className="relative">
                <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-secondary-400 w-4 h-4" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search clients..."
                  className="form-input pl-10"
                />
              </div>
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

      {/* Add/Edit Client Form */}
      {showForm && (
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-secondary-900">
              {editingClient ? 'Edit Client' : 'Add New Client'}
            </h2>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Client Name *</label>
                  <input
                    type="text"
                    value={formData.client_name}
                    onChange={(e) => setFormData({ ...formData, client_name: e.target.value })}
                    className="form-input"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Contact Person</label>
                  <input
                    type="text"
                    value={formData.contact_person}
                    onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Email *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="form-input"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Phone</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Address</label>
                  <textarea
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    rows={3}
                    className="form-input"
                    placeholder="Client address..."
                  />
                </div>
                <div>
                  <label className="form-label">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="form-input"
                    placeholder="City"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="form-label">State</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="form-input"
                    placeholder="State"
                  />
                </div>
                <div>
                  <label className="form-label">Pincode</label>
                  <input
                    type="text"
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    className="form-input"
                    placeholder="Pincode"
                    maxLength="6"
                  />
                </div>
                <div>
                  <label className="form-label">GSTIN</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                    className="form-input"
                    placeholder="GST Number"
                    maxLength="15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">Billing Cycle</label>
                  <select
                    value={formData.billing_cycle}
                    onChange={(e) => setFormData({ ...formData, billing_cycle: e.target.value })}
                    className="form-input"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="half-yearly">Half-Yearly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Next Billing Date</label>
                  <input
                    type="date"
                    value={formData.next_billing_month}
                    onChange={(e) => setFormData({ ...formData, next_billing_month: e.target.value })}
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
                  {submitting ? 'Saving...' : (editingClient ? 'Update Client' : 'Add Client')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clients Table */}
      <div className="card">
        <div className="card-body p-0">
          {filteredClients.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-secondary-500">
                {searchTerm || statusFilter !== 'all' 
                  ? 'No clients match your filters' 
                  : 'No clients found'
                }
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th className="table-cell font-medium text-secondary-900">Client Name</th>
                    <th className="table-cell font-medium text-secondary-900">Contact Person</th>
                    <th className="table-cell font-medium text-secondary-900">Email</th>
                    <th className="table-cell font-medium text-secondary-900">Phone</th>
                    <th className="table-cell font-medium text-secondary-900">Billing Cycle</th>
                    <th className="table-cell font-medium text-secondary-900">Next Billing</th>
                    <th className="table-cell font-medium text-secondary-900">Mobile Numbers</th>
                    <th className="table-cell font-medium text-secondary-900">Status</th>
                    <th className="table-cell font-medium text-secondary-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-200">
                  {filteredClients.map((client) => (
                    <tr key={client.id} className="table-row">
                      <td className="table-cell font-medium text-secondary-900">
                        {client.client_name}
                      </td>
                      <td className="table-cell">{client.contact_person || '-'}</td>
                      <td className="table-cell">{client.email}</td>
                      <td className="table-cell">{client.phone || '-'}</td>
                      <td className="table-cell">
                        <span className={`status-badge ${
                          client.billing_cycle === 'monthly' ? 'bg-green-100 text-green-800' :
                          client.billing_cycle === 'quarterly' ? 'bg-blue-100 text-blue-800' :
                          client.billing_cycle === 'half-yearly' ? 'bg-purple-100 text-purple-800' :
                          'bg-orange-100 text-orange-800'
                        }`}>
                          {client.billing_cycle}
                        </span>
                      </td>
                      <td className="table-cell">
                        {client.next_billing_month ? (
                          <div>
                            <div className="font-medium">
                              {new Date(client.next_billing_month).toLocaleDateString('en-IN', { 
                                year: 'numeric', 
                                month: 'short',
                                day: 'numeric'
                              })}
                            </div>
                            <div className="text-xs text-secondary-500">
                              {(() => {
                                const today = new Date()
                                const nextBilling = new Date(client.next_billing_month)
                                const diffTime = nextBilling - today
                                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                                
                                if (diffDays < 0) return 'Overdue'
                                if (diffDays === 0) return 'Due Today'
                                if (diffDays === 1) return 'Due Tomorrow'
                                return `${diffDays} days left`
                              })()}
                            </div>
                          </div>
                        ) : (
                          <span className="text-secondary-500">-</span>
                        )}
                      </td>
                      <td className="table-cell">
                        <span className="status-badge bg-blue-100 text-blue-800">
                          {client.mobile_count || 0} total
                        </span>
                        {client.active_mobile_count > 0 && (
                          <span className="status-badge status-active ml-1">
                            {client.active_mobile_count} active
                          </span>
                        )}
                      </td>
                      <td className="table-cell">
                        <button
                          onClick={() => toggleClientStatus(client.id, client.status)}
                          className={`status-badge cursor-pointer transition-colors ${
                            client.status === 'active' ? 'status-active hover:bg-green-200' : 'status-inactive hover:bg-red-200'
                          }`}
                        >
                          {client.status}
                        </button>
                      </td>
                      <td className="table-cell">
                        <div className="flex space-x-2">
                          <button 
                            onClick={() => handleEditClient(client)}
                            className="text-primary-600 hover:text-primary-900"
                            title="Edit client"
                          >
                            <FiEdit className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDelete(client.id, client.client_name)}
                            className="text-red-600 hover:text-red-900"
                            title="Delete client"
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

export default Clients
