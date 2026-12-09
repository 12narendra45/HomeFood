/**
 * src/components/AdminInsightsTab.jsx
 * ----------------------------------------------------
 * Admin Task 4:
 *  - Customers & Staff Roles (view customer order/plan history + promote staff roles)
 *  - Sales & Best-Selling Dishes Analytics
 *  - Kitchen Operational Expenses CRUD
 */

import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  Eye,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  addAdminExpense,
  deleteAdminExpense,
  fetchAdminCustomerDetails,
  fetchAdminExpenses,
  fetchAdminProductReport,
  fetchAdminSalesReport,
  fetchAdminUsers,
  updateAdminExpense,
  updateAdminUserRole,
} from '../services/api';
import { getTodayIsoDate } from '../data/fallbackServiceData';
import '../styles/adminInsightsTab.css';

const USER_ROLES = ['customer', 'kitchen_staff', 'delivery_staff', 'admin'];
const EXPENSE_CATEGORIES = [
  'groceries',
  'gas',
  'packaging',
  'labour',
  'delivery_fuel',
  'marketing',
];

const EMPTY_EXPENSE = {
  title: '',
  category: 'groceries',
  amount: '',
  expense_date: getTodayIsoDate(),
  notes: '',
};

export default function AdminInsightsTab({ token }) {
  const [subTab, setSubTab] = useState('users'); // 'users' | 'reports' | 'expenses'
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  // Users & Roles
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [roleDrafts, setRoleDrafts] = useState({});
  const [selectedUserDetails, setSelectedUserDetails] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  // Sales & Best Sellers
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [salesReport, setSalesReport] = useState({ totalSales: 0, totalOrders: 0, salesByDate: {} });
  const [bestSellers, setBestSellers] = useState([]);

  // Expenses
  const [expenses, setExpenses] = useState([]);
  const [editExpenseId, setEditExpenseId] = useState(null);
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE);

  const applyInitialData = useCallback(([usersRes, salesRes, prodRes, expRes]) => {
    const userList = usersRes.customers || [];
    setUsers(userList);
    const nextDrafts = {};
    userList.forEach((u) => {
      nextDrafts[u.id] = u.role || 'customer';
    });
    setRoleDrafts(nextDrafts);
    setSalesReport({
      totalSales: salesRes.totalSales || 0,
      totalOrders: salesRes.totalOrders || 0,
      salesByDate: salesRes.salesByDate || {},
    });
    setBestSellers(prodRes.bestSellers || []);
    setExpenses(expRes.expenses || []);
  }, []);

  const refreshInsights = useCallback(
    async (dateFilters = {}) => {
      try {
        const results = await Promise.all([
          fetchAdminUsers(token, 'all'),
          fetchAdminSalesReport(token, dateFilters),
          fetchAdminProductReport(token),
          fetchAdminExpenses(token),
        ]);
        setErrorMsg('');
        applyInitialData(results);
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [token, applyInitialData]
  );

  useEffect(() => {
    if (!token) return undefined;
    let mounted = true;
    Promise.all([
      fetchAdminUsers(token, 'all'),
      fetchAdminSalesReport(token, {}),
      fetchAdminProductReport(token),
      fetchAdminExpenses(token),
    ])
      .then((results) => {
        if (!mounted) return;
        setErrorMsg('');
        applyInitialData(results);
      })
      .catch((err) => {
        if (mounted) setErrorMsg(err.message);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token, applyInitialData]);

  /* ---------------- Users & Role Promotion ---------------- */
  const handleSaveRole = async (userId) => {
    const nextRole = roleDrafts[userId];
    if (!nextRole) return;
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      const res = await updateAdminUserRole(token, userId, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: nextRole } : u))
      );
      if (selectedUserDetails?.customer?.id === userId) {
        setSelectedUserDetails((prev) =>
          prev ? { ...prev, customer: { ...prev.customer, role: nextRole } } : prev
        );
      }
      setOkMsg(res.message || `Updated role to ${nextRole}.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleInspectCustomer = async (userId) => {
    setIsLoadingDetails(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminCustomerDetails(token, userId);
      setSelectedUserDetails({
        customer: res.customer,
        orders: res.orders || [],
        subscriptions: res.subscriptions || [],
      });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  /* ---------------- Sales Date Filter ---------------- */
  const handleFilterSales = async (e) => {
    e.preventDefault();
    setIsBusy(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminSalesReport(token, { startDate, endDate });
      setSalesReport({
        totalSales: res.totalSales || 0,
        totalOrders: res.totalOrders || 0,
        salesByDate: res.salesByDate || {},
      });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  /* ---------------- Kitchen Expenses CRUD ---------------- */
  const handleSaveExpense = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setOkMsg('');
    if (!expenseForm.title.trim() || !expenseForm.amount) {
      setErrorMsg('Expense title and amount are required.');
      return;
    }

    setIsBusy(true);
    try {
      const payload = {
        title: expenseForm.title.trim(),
        category: expenseForm.category,
        amount: parseFloat(expenseForm.amount),
        expense_date: expenseForm.expense_date || getTodayIsoDate(),
        notes: expenseForm.notes.trim(),
      };
      if (editExpenseId) {
        await updateAdminExpense(token, editExpenseId, payload);
        setOkMsg(`Updated expense "${payload.title}".`);
      } else {
        await addAdminExpense(token, payload);
        setOkMsg(`Recorded expense "${payload.title}".`);
      }
      setEditExpenseId(null);
      setExpenseForm(EMPTY_EXPENSE);
      await refreshInsights({ startDate, endDate });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteExpense = async (exp) => {
    setIsBusy(true);
    setErrorMsg('');
    setOkMsg('');
    try {
      await deleteAdminExpense(token, exp.id);
      setExpenses((prev) => prev.filter((e) => e.id !== exp.id));
      setOkMsg(`Deleted expense "${exp.title}".`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (userSearch.trim()) {
      const q = userSearch.trim().toLowerCase();
      const hay = `${u.name || ''} ${u.phone || ''} ${u.email || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
  const netBalance = salesReport.totalSales - totalExpenses;
  const salesEntries = Object.entries(salesReport.salesByDate || {}).sort((a, b) =>
    b[0].localeCompare(a[0])
  );

  return (
    <div className="space-y-5">
      {errorMsg && <div className="admin-alert-error">{errorMsg}</div>}
      {okMsg && <div className="admin-alert-ok">{okMsg}</div>}

      {/* Sub-Tabs Bar */}
      <div className="ops-subtabs">
        <div className="ops-pill-group">
          <button
            type="button"
            data-active={subTab === 'users'}
            onClick={() => setSubTab('users')}
            className="ops-pill-btn"
          >
            <Users className="w-3.5 h-3.5" />
            Customers &amp; Staff Roles ({users.length})
          </button>
          <button
            type="button"
            data-active={subTab === 'reports'}
            onClick={() => setSubTab('reports')}
            className="ops-pill-btn"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Sales &amp; Best Sellers
          </button>
          <button
            type="button"
            data-active={subTab === 'expenses'}
            onClick={() => setSubTab('expenses')}
            className="ops-pill-btn"
          >
            <Receipt className="w-3.5 h-3.5" />
            Kitchen Expenses ({expenses.length})
          </button>
        </div>

        <button
          type="button"
          disabled={isLoading || isBusy}
          onClick={() => {
            setIsLoading(true);
            refreshInsights({ startDate, endDate });
          }}
          className="admin-secondary-btn"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-espresso-700">
          <Loader2 className="w-5 h-5 animate-spin text-terracotta-500" />
          Loading users, analytics &amp; expenses...
        </div>
      ) : subTab === 'users' ? (
        <div className="admin-grid-2">
          {/* LEFT: Users Directory + Role Manager */}
          <div className="lg:col-span-7 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Users &amp; Staff Roles ({filteredUsers.length})</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="admin-select w-auto py-1.5 text-xs"
                >
                  <option value="all">All Roles</option>
                  <option value="customer">Customers</option>
                  <option value="kitchen_staff">Kitchen Staff</option>
                  <option value="delivery_staff">Delivery Staff</option>
                  <option value="admin">Admins</option>
                </select>
                <div className="menu-search-wrap">
                  <Search className="w-3.5 h-3.5 text-espresso-700/60" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search phone or name..."
                    className="menu-search-input"
                  />
                </div>
              </div>
            </div>

            <div className="admin-list-scroll">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  data-selected={selectedUserDetails?.customer?.id === u.id}
                  className="insights-user-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-espresso-900">
                          {u.name || 'Unnamed User'}
                        </span>
                        <span data-role={u.role} className="insights-role-tag">
                          {u.role.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-espresso-700 mt-0.5">
                        +91 {u.phone} {u.email ? `• ${u.email}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleInspectCustomer(u.id)}
                      className="admin-secondary-btn"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      History
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-cream-200/80">
                    <span className="text-[11px] font-bold text-espresso-700">Role:</span>
                    <select
                      value={roleDrafts[u.id] || u.role}
                      onChange={(e) =>
                        setRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                      }
                      className="admin-select w-auto py-1 text-xs"
                    >
                      {USER_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isBusy || roleDrafts[u.id] === u.role}
                      onClick={() => handleSaveRole(u.id)}
                      className="admin-primary-btn py-1.5"
                    >
                      Update Role
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: Customer Order & Subscription Inspector */}
          <div className="lg:col-span-5 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">Customer Activity</h2>
            </div>

            {isLoadingDetails ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-espresso-700">
                <Loader2 className="w-4 h-4 animate-spin text-terracotta-500" />
                Loading customer history...
              </div>
            ) : !selectedUserDetails ? (
              <p className="text-xs text-espresso-700 py-8 text-center">
                Click <strong>History</strong> on any user row to view their orders &amp;
                subscriptions.
              </p>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-2xl bg-white border border-cream-200">
                  <p className="text-sm font-bold text-espresso-900">
                    {selectedUserDetails.customer.name || 'Customer'}
                  </p>
                  <p className="text-espresso-700">
                    +91 {selectedUserDetails.customer.phone} •{' '}
                    {selectedUserDetails.customer.email || 'No email'}
                  </p>
                </div>

                <div>
                  <p className="admin-label mb-1.5">
                    Orders ({selectedUserDetails.orders.length})
                  </p>
                  {selectedUserDetails.orders.length === 0 ? (
                    <p className="text-espresso-700">No orders placed yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {selectedUserDetails.orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="p-2.5 rounded-xl bg-white border border-cream-200 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-espresso-900">#{ord.order_number}</p>
                            <p className="text-espresso-700">
                              {ord.delivery_date} • {ord.order_status}
                            </p>
                          </div>
                          <span className="font-bold text-terracotta-600">
                            ₹{ord.total_amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="admin-label mb-1.5">
                    Subscriptions ({selectedUserDetails.subscriptions.length})
                  </p>
                  {selectedUserDetails.subscriptions.length === 0 ? (
                    <p className="text-espresso-700">No meal plans subscribed.</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedUserDetails.subscriptions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-2.5 rounded-xl bg-white border border-cream-200"
                        >
                          <p className="font-bold text-espresso-900">{sub.plan_name}</p>
                          <p className="text-espresso-700">
                            {sub.status} • {sub.meals_remaining}/{sub.total_meals} meals left
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : subTab === 'reports' ? (
        <div className="space-y-6">
          {/* Date Filter & Revenue/Profit KPIs */}
          <form onSubmit={handleFilterSales} className="orders-toolbar">
            <div className="flex flex-wrap items-end gap-3">
              <div className="admin-field">
                <label htmlFor="rep-start" className="admin-label">
                  From Date
                </label>
                <input
                  id="rep-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="admin-inline-num w-auto px-3"
                />
              </div>
              <div className="admin-field">
                <label htmlFor="rep-end" className="admin-label">
                  To Date
                </label>
                <input
                  id="rep-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="admin-inline-num w-auto px-3"
                />
              </div>
              <button type="submit" disabled={isBusy} className="admin-primary-btn">
                Apply Date Range
              </button>
            </div>
          </form>

          <div className="insights-summary-grid">
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">Total Sales</span>
              <span className="admin-kpi-value">₹{salesReport.totalSales.toFixed(0)}</span>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">Orders Count</span>
              <span className="admin-kpi-value">{salesReport.totalOrders}</span>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">Kitchen Expenses</span>
              <span className="admin-kpi-value">₹{totalExpenses.toFixed(0)}</span>
            </div>
            <div className="admin-kpi-card">
              <span className="admin-kpi-label">Net Balance</span>
              <span className="admin-kpi-value">₹{netBalance.toFixed(0)}</span>
            </div>
          </div>

          <div className="admin-grid-2">
            <div className="lg:col-span-6 admin-card">
              <div className="admin-card-head">
                <h3 className="admin-card-title">Sales by Date</h3>
              </div>
              {salesEntries.length === 0 ? (
                <p className="text-xs text-espresso-700 py-6 text-center">
                  No completed sales recorded for this range yet.
                </p>
              ) : (
                <div className="admin-list-scroll">
                  {salesEntries.map(([dateKey, amt]) => (
                    <div key={dateKey} className="insights-rank-row">
                      <span className="text-xs font-bold text-espresso-900">{dateKey}</span>
                      <span className="text-sm font-bold text-terracotta-600">
                        ₹{Number(amt).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 admin-card">
              <div className="admin-card-head">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-terracotta-500" />
                  <h3 className="admin-card-title">Best-Selling Bowls</h3>
                </div>
              </div>
              {bestSellers.length === 0 ? (
                <p className="text-xs text-espresso-700 py-6 text-center">
                  No dish sales recorded yet.
                </p>
              ) : (
                <div className="admin-list-scroll">
                  {bestSellers.map((prod, idx) => (
                    <div key={prod.foodName} className="insights-rank-row">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="insights-rank-num">{idx + 1}</span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-espresso-900 truncate">
                            {prod.foodName}
                          </p>
                          <p className="text-xs text-espresso-700">
                            {prod.totalSold} bowls sold
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-sage-600 shrink-0">
                        ₹{prod.totalRevenue}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Kitchen Operational Expenses Tab */
        <div className="admin-grid-2">
          <form onSubmit={handleSaveExpense} className="lg:col-span-5 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">
                {editExpenseId ? 'Edit Expense' : 'Record Kitchen Expense'}
              </h2>
              {editExpenseId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditExpenseId(null);
                    setExpenseForm(EMPTY_EXPENSE);
                  }}
                  className="admin-secondary-btn"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="admin-field">
              <label htmlFor="exp-title" className="admin-label">
                Expense Description *
              </label>
              <input
                id="exp-title"
                type="text"
                value={expenseForm.title}
                onChange={(e) =>
                  setExpenseForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder="e.g., Morning vegetables & Sona Masoori rice"
                className="admin-input"
              />
            </div>

            <div className="admin-form-grid">
              <div className="admin-field">
                <label htmlFor="exp-cat" className="admin-label">
                  Category
                </label>
                <select
                  id="exp-cat"
                  value={expenseForm.category}
                  onChange={(e) =>
                    setExpenseForm((f) => ({ ...f, category: e.target.value }))
                  }
                  className="admin-select capitalize"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-field">
                <label htmlFor="exp-amt" className="admin-label">
                  Amount (₹) *
                </label>
                <input
                  id="exp-amt"
                  type="number"
                  min="1"
                  step="0.01"
                  value={expenseForm.amount}
                  onChange={(e) =>
                    setExpenseForm((f) => ({ ...f, amount: e.target.value }))
                  }
                  placeholder="850"
                  className="admin-input"
                />
              </div>
            </div>

            <div className="admin-field">
              <label htmlFor="exp-date" className="admin-label">
                Expense Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={expenseForm.expense_date}
                onChange={(e) =>
                  setExpenseForm((f) => ({ ...f, expense_date: e.target.value }))
                }
                className="admin-input"
              />
            </div>

            <div className="admin-field">
              <label htmlFor="exp-notes" className="admin-label">
                Notes (Optional)
              </label>
              <input
                id="exp-notes"
                type="text"
                value={expenseForm.notes}
                onChange={(e) =>
                  setExpenseForm((f) => ({ ...f, notes: e.target.value }))
                }
                placeholder="Vendor bill # or remarks"
                className="admin-input"
              />
            </div>

            <button type="submit" disabled={isBusy} className="admin-primary-btn">
              {editExpenseId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {editExpenseId ? 'Update Expense' : 'Add Expense'}
            </button>
          </form>

          <div className="lg:col-span-7 admin-card">
            <div className="admin-card-head">
              <h2 className="admin-card-title">
                Expense Ledger ({expenses.length})
              </h2>
              <span className="text-sm font-bold text-terracotta-600">
                Total: ₹{totalExpenses.toFixed(2)}
              </span>
            </div>

            {expenses.length === 0 ? (
              <p className="text-xs text-espresso-700 py-8 text-center">
                No expenses recorded yet.
              </p>
            ) : (
              <div className="admin-list-scroll">
                {expenses.map((exp) => (
                  <div key={exp.id} className="ops-sub-card">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-espresso-900 truncate">
                          {exp.title}
                        </p>
                        <span className="insights-cat-chip">
                          {exp.category.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-espresso-700 mt-0.5">
                        {exp.expense_date} {exp.notes ? `• ${exp.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-espresso-900">
                        ₹{exp.amount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditExpenseId(exp.id);
                          setExpenseForm({
                            title: exp.title,
                            category: exp.category,
                            amount: String(exp.amount),
                            expense_date: exp.expense_date,
                            notes: exp.notes || '',
                          });
                        }}
                        aria-label={`Edit ${exp.title}`}
                        className="admin-icon-btn"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeleteExpense(exp)}
                        aria-label={`Delete ${exp.title}`}
                        className="admin-icon-btn"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-600" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

