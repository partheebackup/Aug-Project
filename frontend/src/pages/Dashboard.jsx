import { useState, useEffect } from 'react'
import { toast } from 'react-toastify'
import { FiCalendar, FiUsers, FiSmartphone, FiPackage, FiTrendingUp, FiAlertCircle } from 'react-icons/fi'
import api from '../services/api'
import LoadingSpinner from '../components/LoadingSpinner'

const Dashboard = () => {
  const [stats, setStats] = useState(null)
  const [reminders, setReminders] = useState([])
  const [loading, setLoading] = useState(true)
  const [processingRecharge, setProcessingRecharge] = useState(null)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const [statsResponse, remindersResponse] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/reminders')
      ])
      
      setStats(statsResponse.data.data)
      setReminders(remindersResponse.data.data.reminders)
    } catch (error) {
      toast.error('Failed to load dashboard data')
      console.error('Dashboard error:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleQuickRecharge = async (mobileNumberId, mobileNumber) => {
    if (window.confirm(`Confirm quick recharge for ${mobileNumber}?`)) {
      setProcessingRecharge(mobileNumberId)
      try {
        await api.post('/dashboard/quick-recharge', {
          mobile_number_id: mobileNumberId,
          recharge_date: new Date().toISOString().split('T')[0]
        })
        
        toast.success('Quick recharge completed successfully!')
        fetchDashboardData() // Refresh data
      } catch (error) {
        toast.error('Failed to process quick recharge')
        console.error('Quick recharge error:', error)
      } finally {
        setProcessingRecharge(null)
      }
    }
  }

  const getExpiryStatus = (daysRemaining) => {
    if (daysRemaining < 0) return 'overdue'
    if (daysRemaining <= 7) return 'critical'
    if (daysRemaining <= 15) return 'warning'
    return 'normal'
  }

  const getStatusBadge = (daysRemaining) => {
    const status = getExpiryStatus(daysRemaining)
    const baseClasses = 'status-badge'
    
    switch (status) {
      case 'overdue':
        return `${baseClasses} status-overdue`
      case 'critical':
        return `${baseClasses} bg-red-100 text-red-800`
      case 'warning':
        return `${baseClasses} status-expiring`
      default:
        return `${baseClasses} status-active`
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
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FiUsers className="h-8 w-8 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Total Clients</p>
                <p className="text-2xl font-bold text-secondary-900">{stats?.total_clients || 0}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FiSmartphone className="h-8 w-8 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Active Numbers</p>
                <p className="text-2xl font-bold text-secondary-900">{stats?.total_active_numbers || 0}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FiPackage className="h-8 w-8 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Total Plans</p>
                <p className="text-2xl font-bold text-secondary-900">{stats?.total_plans || 0}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FiCalendar className="h-8 w-8 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Today's Recharges</p>
                <p className="text-2xl font-bold text-secondary-900">{stats?.today_recharges || 0}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <FiTrendingUp className="h-8 w-8 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-secondary-500">Monthly Revenue</p>
                <p className="text-2xl font-bold text-secondary-900">₹{stats?.monthly_revenue || 0}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recharge Reminders */}
      <div className="card">
        <div className="card-header">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <FiAlertCircle className="h-5 w-5 text-orange-500 mr-2" />
              <h3 className="text-lg font-medium text-secondary-900">
                Recharge Reminders (Next 15 Days)
              </h3>
            </div>
            <span className="status-badge bg-orange-100 text-orange-800">
              {reminders.length} numbers
            </span>
          </div>
        </div>
        <div className="card-body p-0">
          {reminders.length === 0 ? (
            <div className="text-center py-12">
              <FiCalendar className="h-12 w-12 text-secondary-300 mx-auto mb-4" />
              <p className="text-secondary-500">No recharges due in the next 15 days</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead className="table-header">
                  <tr>
                    <th className="table-cell font-medium text-secondary-900">Mobile Number</th>
                    <th className="table-cell font-medium text-secondary-900">Client</th>
                    <th className="table-cell font-medium text-secondary-900">Current Plan</th>
                    <th className="table-cell font-medium text-secondary-900">Expiry Date</th>
                    <th className="table-cell font-medium text-secondary-900">Days Remaining</th>
                    <th className="table-cell font-medium text-secondary-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary-200">
                  {reminders.map((reminder) => (
                    <tr key={reminder.id} className="table-row">
                      <td className="table-cell font-medium text-secondary-900">
                        {reminder.mobile_number}
                      </td>
                      <td className="table-cell">
                        <div>
                          <div className="font-medium text-secondary-900">{reminder.client_name}</div>
                          <div className="text-sm text-secondary-500">{reminder.contact_person}</div>
                        </div>
                      </td>
                      <td className="table-cell">
                        <div>
                          <div className="font-medium">{reminder.plan_name}</div>
                          <div className="text-sm text-secondary-500">₹{reminder.price}</div>
                        </div>
                      </td>
                      <td className="table-cell">
                        {new Date(reminder.plan_expiry_date).toLocaleDateString()}
                      </td>
                      <td className="table-cell">
                        <span className={getStatusBadge(reminder.days_remaining)}>
                          {reminder.days_remaining >= 0 
                            ? `${reminder.days_remaining} days` 
                            : `${Math.abs(reminder.days_remaining)} days overdue`
                          }
                        </span>
                      </td>
                      <td className="table-cell">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleQuickRecharge(reminder.id, reminder.mobile_number)}
                            disabled={processingRecharge === reminder.id}
                            className="btn btn-sm btn-primary"
                          >
                            {processingRecharge === reminder.id ? (
                              <div className="flex items-center">
                                <LoadingSpinner size="sm" className="mr-1" />
                                Processing...
                              </div>
                            ) : (
                              'Quick Recharge'
                            )}
                          </button>
                          <button className="btn btn-sm btn-secondary">
                            Change Plan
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

export default Dashboard
