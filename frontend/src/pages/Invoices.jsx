import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { FiPlus, FiEye, FiDownload, FiSearch, FiFilter, FiTrash2, FiMail, FiCheck } from 'react-icons/fi'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const Invoices = () => {
  const [invoices, setInvoices] = useState([])
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [clientFilter, setClientFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateRange, setDateRange] = useState({ start: '', end: '' })
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [showInvoiceModal, setShowInvoiceModal] = useState(false)
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [generateData, setGenerateData] = useState({
    invoiceDate: new Date().toISOString().split('T')[0],
    selectedClients: []
  })
  const [generating, setGenerating] = useState(false)
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailData, setEmailData] = useState({
    invoiceId: null,
    recipientEmail: '',
    clientName: ''
  })
  const [sendingEmail, setSendingEmail] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    fetchInvoices()
  }, [searchTerm, clientFilter, statusFilter, dateRange])

  const fetchData = async () => {
    try {
      const [invoicesRes, clientsRes] = await Promise.all([
        api.get('/invoices'),
        api.get('/clients')
      ])
      
      setInvoices(invoicesRes.data.data.invoices)
      setClients(clientsRes.data.data.clients)
    } catch (error) {
      toast.error('Failed to load data')
      console.error('Data loading error:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchInvoices = async () => {
    try {
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (clientFilter !== 'all') params.append('client_id', clientFilter)
      if (statusFilter !== 'all') params.append('status', statusFilter)
      if (dateRange.start) params.append('start_date', dateRange.start)
      if (dateRange.end) params.append('end_date', dateRange.end)
      
      const response = await api.get(`/invoices?${params.toString()}`)
      setInvoices(response.data.data.invoices)
    } catch (error) {
      toast.error('Failed to load invoices')
      console.error('Invoices error:', error)
    }
  }

  const handleDownloadInvoice = async (invoiceId) => {
    try {
      const response = await api.get(`/pdf-clean/${invoiceId}/download-clean`, {
        responseType: 'blob'
      })
      
      // Check if response is actually a PDF
      if (response.data.type === 'application/pdf' || response.headers['content-type'] === 'application/pdf') {
        const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
        const link = document.createElement('a')
        link.href = url
        link.setAttribute('download', `invoice-${invoiceId}.pdf`)
        document.body.appendChild(link)
        link.click()
        link.remove()
        window.URL.revokeObjectURL(url)
        
        toast.success('Invoice downloaded successfully')
      } else {
        // Handle error response that came as blob
        const text = await response.data.text()
        const errorData = JSON.parse(text)
        toast.error(errorData.message || 'Failed to download invoice')
      }
    } catch (error) {
      console.error('Download error:', error)
      if (error.response?.data) {
        try {
          const text = await error.response.data.text()
          const errorData = JSON.parse(text)
          toast.error(errorData.message || 'Failed to download invoice')
        } catch {
          toast.error('Failed to download invoice')
        }
      } else {
        toast.error('Failed to download invoice')
      }
    }
  }

  const handleViewInvoice = async (invoiceId) => {
    try {
      const response = await api.get(`/invoices/${invoiceId}`)
      const invoiceData = response.data.data
      // Combine invoice and line_items into a single object for easier access
      const combinedData = {
        ...invoiceData.invoice,
        line_items: invoiceData.line_items
      }
      setSelectedInvoice(combinedData)
      setShowInvoiceModal(true)
    } catch (error) {
      toast.error('Failed to load invoice details')
      console.error('View invoice error:', error)
    }
  }

  const handleDeleteInvoice = async (invoiceId, invoiceNumber, status) => {
    // Only allow deletion of draft invoices
    if (status !== 'draft') {
      toast.error('Only draft invoices can be deleted')
      return
    }

    if (!window.confirm(`Are you sure you want to delete invoice ${invoiceNumber}? This action cannot be undone.`)) {
      return
    }

    try {
      await api.delete(`/invoices/${invoiceId}`)
      toast.success('Invoice deleted successfully')
      fetchData() // Refresh the invoice list
    } catch (error) {
      toast.error('Failed to delete invoice')
      console.error('Delete invoice error:', error)
    }
  }

  const handleEmailInvoice = (invoice) => {
    setEmailData({
      invoiceId: invoice.id,
      recipientEmail: invoice.client_email || '',
      clientName: invoice.client_name
    })
    setShowEmailModal(true)
  }

  const handleSendEmail = async () => {
    if (!emailData.recipientEmail) {
      toast.error('Please enter recipient email address')
      return
    }

    setSendingEmail(true)
    try {
      const response = await api.post(`/invoices/${emailData.invoiceId}/send-email`, {
        recipientEmail: emailData.recipientEmail
      })

      toast.success(response.data.message)
      setShowEmailModal(false)
      setEmailData({
        invoiceId: null,
        recipientEmail: '',
        clientName: ''
      })
      fetchData() // Refresh the invoice list to update status
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send email')
      console.error('Send email error:', error)
    } finally {
      setSendingEmail(false)
    }
  }

  const handleMarkAsPaid = async (invoiceId, invoiceNumber) => {
    if (!window.confirm(`Mark invoice ${invoiceNumber} as paid?`)) {
      return
    }

    try {
      const response = await api.put(`/invoices/${invoiceId}/status`, {
        status: 'paid'
      })

      toast.success(`Invoice ${invoiceNumber} marked as paid`)
      fetchData() // Refresh the invoice list to update status
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update invoice status')
      console.error('Mark as paid error:', error)
    }
  }

  const handleGenerateInvoices = async () => {
    if (generateData.selectedClients.length === 0) {
      toast.error('Please select at least one client')
      return
    }

    setGenerating(true)
    try {
      const response = await api.post('/invoices/generate-custom', {
        invoice_date: generateData.invoiceDate,
        client_ids: generateData.selectedClients
      })

      toast.success(`Generated ${response.data.data.invoices_created} invoices successfully`)
      setShowGenerateModal(false)
      setGenerateData({
        invoiceDate: new Date().toISOString().split('T')[0],
        selectedClients: []
      })
      fetchData() // Refresh the invoice list
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate invoices')
      console.error('Generate invoices error:', error)
    } finally {
      setGenerating(false)
    }
  }

  const handleClientSelection = (clientId) => {
    setGenerateData(prev => ({
      ...prev,
      selectedClients: prev.selectedClients.includes(clientId)
        ? prev.selectedClients.filter(id => id !== clientId)
        : [...prev.selectedClients, clientId]
    }))
  }

  const formatCurrency = (amount) => {
    const num = parseFloat(amount) || 0
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(num)
  }

  const calculateSubtotal = (invoice) => {
    const base = parseFloat(invoice.total_base_charges) || 0
    const cess = parseFloat(invoice.total_cess) || 0
    const addon = parseFloat(invoice.total_addon_charges) || 0
    return base + cess + addon
  }

  const calculateTax = (invoice) => {
    const cgst = parseFloat(invoice.total_cgst) || 0
    const sgst = parseFloat(invoice.total_sgst) || 0
    return cgst + sgst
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
        <h1 className="text-2xl font-bold text-secondary-900">Invoices</h1>
        <button 
          onClick={() => setShowGenerateModal(true)}
          className="btn btn-primary"
        >
          <FiPlus className="w-4 h-4 mr-2" />
          Generate Invoice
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
                  placeholder="Search invoices..."
                  className="form-input pl-10"
                />
              </div>
            </div>
            <div>
              <label className="form-label">Client</label>
              <select
                value={clientFilter}
                onChange={(e) => setClientFilter(e.target.value)}
                className="form-input w-full"
                style={{ minWidth: '150px' }}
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
              <label className="form-label">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="form-input"
              >
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
            <div>
              <label className="form-label">From Date</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">To Date</label>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="form-input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <FiEye className="w-4 h-4 text-blue-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Total Invoices</p>
                <p className="text-2xl font-bold text-secondary-900">
                  {invoices.length}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <FiEye className="w-4 h-4 text-green-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Paid</p>
                <p className="text-2xl font-bold text-secondary-900">
                  {invoices.filter(inv => inv.status === 'paid').length}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <FiEye className="w-4 h-4 text-yellow-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Pending</p>
                <p className="text-2xl font-bold text-secondary-900">
                  {invoices.filter(inv => inv.status === 'sent').length}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                  <FiEye className="w-4 h-4 text-red-600" />
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Overdue</p>
                <p className="text-2xl font-bold text-secondary-900">
                  {invoices.filter(inv => inv.status === 'overdue').length}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card">
        <div className="card-body p-0">
          {invoices.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-secondary-500">No invoices found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th className="table-cell font-medium text-secondary-900">Invoice #</th>
                    <th className="table-cell font-medium text-secondary-900">Client</th>
                    <th className="table-cell font-medium text-secondary-900">Date</th>
                    <th className="table-cell font-medium text-secondary-900">Due Date</th>
                    <th className="table-cell font-medium text-secondary-900">Amount</th>
                    <th className="table-cell font-medium text-secondary-900">Tax</th>
                    <th className="table-cell font-medium text-secondary-900">Total</th>
                    <th className="table-cell font-medium text-secondary-900">Status</th>
                    <th className="table-cell font-medium text-secondary-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-200">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id} className="table-row">
                      <td className="table-cell font-medium text-secondary-900">
                        {invoice.invoice_number}
                      </td>
                      <td className="table-cell">{invoice.client_name}</td>
                      <td className="table-cell">
                        {new Date(invoice.billing_period_start).toLocaleDateString()}
                      </td>
                      <td className="table-cell">
                        {new Date(invoice.billing_period_end).toLocaleDateString()}
                      </td>
                      <td className="table-cell">{formatCurrency(calculateSubtotal(invoice))}</td>
                      <td className="table-cell">{formatCurrency(calculateTax(invoice))}</td>
                      <td className="table-cell font-medium">{formatCurrency(invoice.grand_total || 0)}</td>
                      <td className="table-cell">
                        <span className={`status-badge ${
                          invoice.status === 'paid' ? 'bg-green-100 text-green-800' :
                          invoice.status === 'sent' ? 'bg-blue-100 text-blue-800' :
                          invoice.status === 'overdue' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {invoice.status}
                        </span>
                      </td>
                      <td className="table-cell">
                        <div className="flex space-x-2">
                          <button 
                            onClick={() => handleViewInvoice(invoice.id)}
                            className="text-primary-600 hover:text-primary-900"
                            title="View Invoice"
                          >
                            <FiEye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDownloadInvoice(invoice.id)}
                            className="text-secondary-600 hover:text-secondary-900"
                            title="Download Invoice"
                          >
                            <FiDownload className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEmailInvoice(invoice)}
                            className="text-green-600 hover:text-green-900"
                            title="Send Email"
                          >
                            <FiMail className="w-4 h-4" />
                          </button>
                          {invoice.status === 'sent' && (
                            <button
                              onClick={() => handleMarkAsPaid(invoice.id, invoice.invoice_number)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Mark as Paid"
                            >
                              <FiCheck className="w-4 h-4" />
                            </button>
                          )}
                          {invoice.status === 'draft' && (
                            <button
                              onClick={() => handleDeleteInvoice(invoice.id, invoice.invoice_number, invoice.status)}
                              className="text-red-600 hover:text-red-900"
                              title="Delete Draft Invoice"
                            >
                              <FiTrash2 className="w-4 h-4" />
                            </button>
                          )}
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

      {/* Generate Invoice Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={() => setShowGenerateModal(false)}></div>
            </div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Generate Invoices
                  </h3>
                  <button
                    onClick={() => setShowGenerateModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <span className="sr-only">Close</span>
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Billing Period Start Date
                  </label>
                  <input
                    type="date"
                    value={generateData.invoiceDate}
                    onChange={(e) => setGenerateData(prev => ({ ...prev, invoiceDate: e.target.value }))}
                    className="form-input w-full"
                  />
                  <p className="mt-1 text-sm text-gray-500">
                    End date will be automatically calculated based on the client's next billing cycle
                  </p>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Clients
                  </label>
                  <div className="max-h-60 overflow-y-auto border border-gray-300 rounded-md p-3">
                    {clients.map(client => (
                      <div key={client.id} className="flex items-center mb-2">
                        <input
                          type="checkbox"
                          id={`client-${client.id}`}
                          checked={generateData.selectedClients.includes(client.id)}
                          onChange={() => handleClientSelection(client.id)}
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                        />
                        <label 
                          htmlFor={`client-${client.id}`}
                          className="ml-2 text-sm text-gray-900 cursor-pointer"
                        >
                          {client.client_name}
                        </label>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex space-x-2">
                    <button
                      onClick={() => setGenerateData(prev => ({ 
                        ...prev, 
                        selectedClients: clients.map(c => c.id) 
                      }))}
                      className="text-sm text-primary-600 hover:text-primary-700"
                    >
                      Select All
                    </button>
                    <button
                      onClick={() => setGenerateData(prev => ({ 
                        ...prev, 
                        selectedClients: [] 
                      }))}
                      className="text-sm text-gray-600 hover:text-gray-700"
                    >
                      Clear All
                    </button>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={handleGenerateInvoices}
                  disabled={generating || generateData.selectedClients.length === 0}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {generating ? 'Generating...' : `Generate ${generateData.selectedClients.length} Invoice${generateData.selectedClients.length !== 1 ? 's' : ''}`}
                </button>
                <button
                  onClick={() => setShowGenerateModal(false)}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Invoice View Modal */}
      {showInvoiceModal && selectedInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={() => setShowInvoiceModal(false)}></div>
            </div>

            <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">
                    Invoice Details - {selectedInvoice.invoice_number}
                  </h3>
                  <button
                    onClick={() => setShowInvoiceModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <span className="sr-only">Close</span>
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Seller Information</h4>
                    <p><strong>Company:</strong> Akchayaa Agencies</p>
                    <p><strong>Address:</strong> 1/6, Sriram Nagar, Anaimalai - 642104</p>
                    <p><strong>Contact:</strong> 96325 33303</p>
                    <p><strong>Email:</strong> akchayaaa@gmail.com</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Client Information</h4>
                    <p><strong>Name:</strong> {selectedInvoice.client_name || 'N/A'}</p>
                    <p><strong>Contact:</strong> {selectedInvoice.contact_person || selectedInvoice.phone || 'N/A'}</p>
                    <p><strong>Email:</strong> {selectedInvoice.email || selectedInvoice.client_email || 'N/A'}</p>
                    {selectedInvoice.address && (
                      <p><strong>Address:</strong> {selectedInvoice.address}</p>
                    )}
                    {selectedInvoice.gstin && (
                      <p><strong>GSTIN:</strong> {selectedInvoice.gstin}</p>
                    )}
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-2">Invoice Information</h4>
                    <p><strong>Billing Period:</strong> {
                      selectedInvoice.billing_period_start && selectedInvoice.billing_period_end
                        ? `${new Date(selectedInvoice.billing_period_start).toLocaleDateString()} to ${new Date(selectedInvoice.billing_period_end).toLocaleDateString()}`
                        : 'N/A'
                    }</p>
                    <p><strong>Status:</strong> 
                      <span className={`ml-2 px-2 py-1 rounded text-xs ${
                        selectedInvoice.status === 'paid' ? 'bg-green-100 text-green-800' :
                        selectedInvoice.status === 'sent' ? 'bg-blue-100 text-blue-800' :
                        selectedInvoice.status === 'overdue' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {selectedInvoice.status || 'N/A'}
                      </span>
                    </p>
                    <p><strong>Generated:</strong> {
                      selectedInvoice.generated_at
                        ? new Date(selectedInvoice.generated_at).toLocaleDateString()
                        : 'N/A'
                    }</p>
                    <p><strong>Billing Days:</strong> {
                      selectedInvoice.billing_period_start && selectedInvoice.billing_period_end
                        ? (() => {
                            const startDate = new Date(selectedInvoice.billing_period_start);
                            const endDate = new Date(selectedInvoice.billing_period_end);
                            // Add 1 to include both start and end dates
                            const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
                            return days;
                          })()
                        : 'N/A'
                    }</p>
                  </div>
                </div>

                {selectedInvoice.line_items && selectedInvoice.line_items.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold text-gray-900 mb-2">Line Items</h4>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Mobile Number</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Plan</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Days</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Base</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">CESS</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Add-on</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {selectedInvoice.line_items.map((item, index) => {
                            // Calculate subtotal for each line: Base + CESS + Addon
                            const lineSubtotal = (item.base_amount || 0) + (item.cess_amount || 0) + (item.addon_amount || 0);
                            return (
                            <tr key={index}>
                              <td className="px-3 py-2 text-sm text-gray-900">{item.mobile_number}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{item.plan_name}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{item.billing_days}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{formatCurrency(item.base_amount || 0)}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{formatCurrency(item.cess_amount || 0)}</td>
                              <td className="px-3 py-2 text-sm text-gray-900">{formatCurrency(item.addon_amount || 0)}</td>
                              <td className="px-3 py-2 text-sm font-medium text-gray-900">{formatCurrency(lineSubtotal)}</td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="border-t pt-4">
                  <div className="flex justify-end">
                    <div className="w-64">
                      <div className="flex justify-between py-1">
                        <span>Subtotal:</span>
                        <span>{formatCurrency((selectedInvoice.total_base_charges || 0) + (selectedInvoice.total_cess || 0) + (selectedInvoice.total_addon_charges || 0))}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span>CGST (9%):</span>
                        <span>{formatCurrency(selectedInvoice.total_cgst || 0)}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span>SGST (9%):</span>
                        <span>{formatCurrency(selectedInvoice.total_sgst || 0)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-t font-semibold text-lg">
                        <span>Grand Total:</span>
                        <span>{formatCurrency(selectedInvoice.grand_total || 0)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  onClick={() => handleDownloadInvoice(selectedInvoice.id)}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Download PDF
                </button>
                <button
                  onClick={() => setShowInvoiceModal(false)}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Send Invoice by Email
                </h3>
                <button
                  onClick={() => setShowEmailModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <span className="sr-only">Close</span>
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <div className="mb-4">
                <p className="text-sm text-gray-600 mb-2">
                  Client: <span className="font-medium">{emailData.clientName}</span>
                </p>
              </div>

              <div className="mb-4">
                <label htmlFor="recipientEmail" className="block text-sm font-medium text-gray-700 mb-1">
                  Recipient Email Address
                </label>
                <input
                  type="email"
                  id="recipientEmail"
                  value={emailData.recipientEmail}
                  onChange={(e) => setEmailData(prev => ({
                    ...prev,
                    recipientEmail: e.target.value
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Enter email address"
                  required
                />
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-md p-3 mb-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <FiMail className="h-5 w-5 text-blue-400" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-blue-700">
                      The invoice will be sent as a PDF attachment with a professional email template.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowEmailModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  disabled={sendingEmail}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendEmail}
                  disabled={sendingEmail || !emailData.recipientEmail}
                  className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {sendingEmail ? 'Sending...' : 'Send Email'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Invoices
