/**
 * src/components/AdminPanel.jsx
 * ----------------------------------------------------
 * Admin Studio Portal (Protected for role === 'admin')
 * Cleanly separated Admin Task 1 sections:
 *  - Tab 1: Overview KPIs & Kitchen Settings
 *  - Tab 2: Food Catalog (Add / Edit / Hide / Delete dishes + Supabase Storage upload)
 *  - Tab 3: Table Specials (Max 6 bowls on the 3D Oak Table) & Daily Menu Schedule
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChefHat,
  LayoutDashboard,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  TrendingUp,
  Upload,
  Utensils,
  X,
} from 'lucide-react';
import {
  createAdminMenuItem,
  deleteAdminMenuItem,
  fetchAdminDashboard,
  fetchAdminMenuCatalog,
  fetchAdminSettings,
  fetchScheduledMenuForDate,
  removeMenuAvailability,
  resolveMediaUrl,
  scheduleMenuAvailability,
  updateAdminMenuItem,
  updateAdminSetting,
  updateMenuAvailability,
  uploadAdminMenuImage,
} from '../services/api';
import { getTodayIsoDate } from '../data/fallbackServiceData';
import AdminOrdersTab from './AdminOrdersTab';
import AdminOperationsTab from './AdminOperationsTab';
import AdminInsightsTab from './AdminInsightsTab';
import '../styles/adminPanel.css';

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview & Settings', Icon: LayoutDashboard },
  { id: 'catalog', label: 'Food Catalog', Icon: Utensils },
  { id: 'specials', label: "Table Specials & Daily Menu", Icon: Sparkles },
  { id: 'orders', label: 'Orders & Delivery', Icon: ShoppingBag },
  { id: 'areas', label: 'Zones, Slots & Plans', Icon: Truck },
  { id: 'reports', label: 'Customers, Reports & Expenses', Icon: TrendingUp },
];

const MAX_TABLE_BOWLS = 6;
const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'special', 'snack'];

const EMPTY_DISH_FORM = {
  name: '',
  description: '',
  category: 'lunch',
  base_price: '',
  portion_size: 'Serves 1',
  is_veg: true,
  image_url: '',
};

function parseSpecialIds(rawValue) {
  if (!rawValue) return [];
  try {
    const arr = JSON.parse(rawValue);
    return Array.isArray(arr)
      ? arr.map((id) => Number(id)).filter((id) => !Number.isNaN(id)).slice(0, MAX_TABLE_BOWLS)
      : [];
  } catch {
    return [];
  }
}

export default function AdminPanel({ token, user, onClose, onMenuMutated }) {
  const [activeTab, setActiveTab] = useState('catalog');
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');

  // Overview & Settings
  const [summary, setSummary] = useState(null);
  const [settingsMap, setSettingsMap] = useState({});
  const [tableSpecialIds, setTableSpecialIds] = useState([]);

  // Master Catalog & Daily Menu
  const [catalog, setCatalog] = useState([]);
  const [scheduleDate, setScheduleDate] = useState(() => getTodayIsoDate());
  const [dailyMenu, setDailyMenu] = useState([]);
  const [dailyDrafts, setDailyDrafts] = useState({});

  // Add / Edit Dish Form
  const [editingItemId, setEditingItemId] = useState(null);
  const [dishForm, setDishForm] = useState(EMPTY_DISH_FORM);
  const initialDateRef = useRef(scheduleDate);

  const loadDailyMenu = useCallback(async (targetDate) => {
    try {
      const res = await fetchScheduledMenuForDate(targetDate);
      const list = res.menu || [];
      setDailyMenu(list);
      const drafts = {};
      list.forEach((item) => {
        drafts[item.menuAvailabilityId] = {
          price: String(item.price),
          available_quantity: String(item.availableQuantity),
        };
      });
      setDailyDrafts(drafts);
    } catch {
      setDailyMenu([]);
    }
  }, []);

  const refreshAll = useCallback(
    async (targetDate) => {
      setErrorMsg('');
      try {
        const [dashRes, settingsRes, catalogRes] = await Promise.all([
          fetchAdminDashboard(token),
          fetchAdminSettings(token),
          fetchAdminMenuCatalog(token),
        ]);
        setSummary(dashRes.summary || null);
        const sMap = {};
        (settingsRes.settings || []).forEach((s) => {
          sMap[s.setting_key] = s.setting_value;
        });
        setSettingsMap(sMap);
        setTableSpecialIds(parseSpecialIds(sMap.table_special_ids));
        setCatalog(catalogRes.menu_items || []);
        await loadDailyMenu(targetDate);
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [token, loadDailyMenu]
  );

  useEffect(() => {
    if (!token) return;
    refreshAll(initialDateRef.current);
  }, [token, refreshAll]);

  const handleDateChange = (nextDate) => {
    setScheduleDate(nextDate);
    loadDailyMenu(nextDate);
  };

  const showSuccess = (msg) => {
    setErrorMsg('');
    setOkMsg(msg);
  };

  /* ---------------- Overview Settings Actions ---------------- */
  const handleUpdateSetting = async (key, value) => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      await updateAdminSetting(token, { setting_key: key, setting_value: value });
      setSettingsMap((prev) => ({ ...prev, [key]: value }));
      showSuccess(`Updated setting "${key}".`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  /* ---------------- Master Food Catalog Actions ---------------- */
  const startEditDish = (item) => {
    setEditingItemId(item.id);
    setDishForm({
      name: item.name || '',
      description: item.description || '',
      category: item.category || 'lunch',
      base_price: String(item.base_price ?? ''),
      portion_size: item.portion_size || 'Serves 1',
      is_veg: Boolean(item.is_veg),
      image_url: item.image_url || '',
    });
  };

  const resetDishForm = () => {
    setEditingItemId(null);
    setDishForm(EMPTY_DISH_FORM);
  };

  const handleSaveDish = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!dishForm.name.trim() || dishForm.base_price === '') {
      setErrorMsg('Dish name and base price are required.');
      return;
    }
    if (!dishForm.image_url.trim()) {
      setErrorMsg('Please upload a dish image (or paste an image URL).');
      return;
    }

    setIsBusy(true);
    try {
      const payload = {
        name: dishForm.name.trim(),
        description: dishForm.description.trim(),
        category: dishForm.category,
        base_price: parseFloat(dishForm.base_price),
        portion_size: dishForm.portion_size.trim() || 'Serves 1',
        is_veg: dishForm.is_veg,
        image_url: dishForm.image_url.trim(),
      };

      if (editingItemId) {
        const res = await updateAdminMenuItem(token, editingItemId, payload);
        setCatalog((prev) => prev.map((c) => (c.id === editingItemId ? res.food : c)));
        showSuccess(`Updated "${payload.name}" in Food Catalog.`);
      } else {
        const res = await createAdminMenuItem(token, payload);
        setCatalog((prev) => [...prev, res.food]);
        showSuccess(`Added "${payload.name}" to Food Catalog.`);
      }
      resetDishForm();
      await loadDailyMenu(scheduleDate);
      onMenuMutated();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleCatalogActive = async (item) => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      if (item.is_active) {
        await deleteAdminMenuItem(token, item.id);
        setCatalog((prev) =>
          prev.map((c) => (c.id === item.id ? { ...c, is_active: false } : c))
        );
        showSuccess(`Hidden "${item.name}".`);
      } else {
        await updateAdminMenuItem(token, item.id, { is_active: true });
        setCatalog((prev) =>
          prev.map((c) => (c.id === item.id ? { ...c, is_active: true } : c))
        );
        showSuccess(`Restored "${item.name}".`);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handlePermanentDeleteDish = async (item) => {
    const confirmed = window.confirm(
      `Permanently delete "${item.name}" from database?`
    );
    if (!confirmed) return;

    setIsBusy(true);
    setErrorMsg('');
    try {
      await deleteAdminMenuItem(token, item.id, true);
      setCatalog((prev) => prev.filter((c) => c.id !== item.id));
      if (tableSpecialIds.includes(item.id)) {
        const nextIds = tableSpecialIds.filter((id) => id !== item.id);
        await updateAdminSetting(token, {
          setting_key: 'table_special_ids',
          setting_value: JSON.stringify(nextIds),
        });
        setTableSpecialIds(nextIds);
      }
      if (editingItemId === item.id) resetDishForm();
      await loadDailyMenu(scheduleDate);
      onMenuMutated();
      showSuccess(`Deleted "${item.name}" permanently from database.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleImageFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Please choose an image smaller than 4 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      setIsBusy(true);
      setErrorMsg('');
      try {
        const res = await uploadAdminMenuImage(token, String(reader.result), file.name);
        setDishForm((f) => ({ ...f, image_url: res.imageUrl }));
        const storageLabel =
          res.storage === 'cloudinary'
            ? 'Cloudinary'
            : res.storage === 'cloudflare-r2'
              ? 'Cloudflare R2'
              : 'Supabase Storage';
        showSuccess(`Uploaded dish image to ${storageLabel}!`);
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setIsBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  /* ---------------- 3D Table Specials (Max 6) & Daily Menu Actions ---------------- */
  const handleToggleTableSpecial = async (catalogItem) => {
    const isCurrentlySpecial = tableSpecialIds.includes(catalogItem.id);

    if (!isCurrentlySpecial && tableSpecialIds.length >= MAX_TABLE_BOWLS) {
      setErrorMsg(
        `Maximum ${MAX_TABLE_BOWLS} Special bowls fit on the 3D Table. Remove one first to swap.`
      );
      return;
    }

    setIsBusy(true);
    setErrorMsg('');
    try {
      const nextIds = isCurrentlySpecial
        ? tableSpecialIds.filter((id) => id !== catalogItem.id)
        : [...tableSpecialIds, catalogItem.id];

      // Ensure dish is also published on today's/selected date menu when featured on table
      if (!isCurrentlySpecial && !scheduledByItemId.has(catalogItem.id)) {
        await scheduleMenuAvailability(token, {
          menu_item_id: catalogItem.id,
          date: scheduleDate,
          price: parseFloat(catalogItem.base_price),
          available_quantity: 40,
        });
      }

      await updateAdminSetting(token, {
        setting_key: 'table_special_ids',
        setting_value: JSON.stringify(nextIds),
      });

      setTableSpecialIds(nextIds);
      await loadDailyMenu(scheduleDate);
      onMenuMutated();
      showSuccess(
        isCurrentlySpecial
          ? `Removed "${catalogItem.name}" from Today's 3D Table.`
          : `Added "${catalogItem.name}" to Today's 3D Table Specials (${nextIds.length}/${MAX_TABLE_BOWLS}).`
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handlePublishToDay = async (catalogItem) => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      await scheduleMenuAvailability(token, {
        menu_item_id: catalogItem.id,
        date: scheduleDate,
        price: parseFloat(catalogItem.base_price),
        available_quantity: 40,
      });
      await loadDailyMenu(scheduleDate);
      onMenuMutated();
      showSuccess(`Added "${catalogItem.name}" to ${scheduleDate} full menu.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUpdateDailyRow = async (availId) => {
    const draft = dailyDrafts[availId];
    if (!draft) return;
    setIsBusy(true);
    setErrorMsg('');
    try {
      await updateMenuAvailability(token, availId, {
        price: parseFloat(draft.price) || 0,
        available_quantity: Math.max(0, parseInt(draft.available_quantity, 10) || 0),
      });
      await loadDailyMenu(scheduleDate);
      onMenuMutated();
      showSuccess('Updated daily price and portion count.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemoveFromDay = async (availId, name) => {
    setIsBusy(true);
    setErrorMsg('');
    try {
      await removeMenuAvailability(token, availId);
      setDailyMenu((prev) => prev.filter((d) => d.menuAvailabilityId !== availId));
      onMenuMutated();
      showSuccess(`Removed "${name}" from ${scheduleDate} menu.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const scheduledByItemId = new Map(
    dailyMenu.map((d) => [d.menuItemId, d.menuAvailabilityId])
  );
  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const specialItemsList = tableSpecialIds
    .map((id) => catalogById.get(id))
    .filter(Boolean);
  const kitchenOpen = (settingsMap.kitchen_open_status || 'open') === 'open';

  return (
    <div className="admin-overlay" role="dialog" aria-modal="true" aria-label="Admin Studio">
      {/* Top Bar */}
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <img
            src="/logo-crest.png"
            alt="Rama Kutumba Ruchulu"
            className="admin-topbar-logo"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-semibold text-espresso-900 truncate">
                Kitchen Admin Studio
              </h1>
              <span className="admin-role-badge">{user?.role}</span>
            </div>
            <p className="text-[11px] text-espresso-700 truncate">
              Manage dishes in catalog, up to 6 3D Table Specials, and daily menu items
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              refreshAll(scheduleDate);
            }}
            disabled={isLoading || isBusy}
            className="admin-secondary-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button type="button" onClick={onClose} className="admin-back-btn">
            <ArrowLeft className="w-3.5 h-3.5" />
            Customer View
          </button>
        </div>
      </header>

      {/* Module Tabs Strip */}
      <nav className="admin-nav-strip" aria-label="Admin Modules">
        {ADMIN_TABS.map(({ id, label, Icon, upcoming }) => (
          <button
            key={id}
            type="button"
            data-active={activeTab === id}
            data-upcoming={Boolean(upcoming)}
            onClick={() => {
              setActiveTab(id);
              setErrorMsg('');
              setOkMsg('');
            }}
            className="admin-nav-tab"
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </nav>

      {/* Scrollable Workspace */}
      <main className="admin-content">
        <div className="admin-container">
          {errorMsg && <div className="admin-alert-error">{errorMsg}</div>}
          {okMsg && <div className="admin-alert-ok">{okMsg}</div>}

          {isLoading ? (
            <div className="py-20 flex items-center justify-center gap-2 text-sm text-espresso-700">
              <Loader2 className="w-5 h-5 animate-spin text-terracotta-500" />
              Loading Kitchen Admin workspace...
            </div>
          ) : activeTab === 'overview' ? (
            <div className="space-y-6">
              <div className="admin-kpi-grid">
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Today&apos;s Orders</span>
                  <span className="admin-kpi-value">{summary?.today_orders ?? 0}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Today Revenue</span>
                  <span className="admin-kpi-value">₹{summary?.today_revenue ?? 0}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Active in Kitchen</span>
                  <span className="admin-kpi-value">
                    {summary?.active_orders_in_kitchen ?? 0}
                  </span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Delivered Today</span>
                  <span className="admin-kpi-value">
                    {summary?.delivered_orders_today ?? 0}
                  </span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Active Plans</span>
                  <span className="admin-kpi-value">{summary?.active_subscriptions ?? 0}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Total Customers</span>
                  <span className="admin-kpi-value">{summary?.total_customers ?? 0}</span>
                </div>
              </div>

              <div className="admin-card">
                <div className="admin-card-head">
                  <div className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-terracotta-500" />
                    <h2 className="admin-card-title">Kitchen Operations &amp; Settings</h2>
                  </div>
                </div>

                <div className="admin-kitchen-switch">
                  <div>
                    <p className="text-sm font-bold text-espresso-900">
                      Kitchen Order Acceptance Status
                    </p>
                    <p className="text-xs text-espresso-700">
                      Pause incoming orders anytime during maintenance or holidays.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="admin-status-chip" data-open={kitchenOpen}>
                      {kitchenOpen ? 'Kitchen Open' : 'Kitchen Closed'}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleUpdateSetting(
                          'kitchen_open_status',
                          kitchenOpen ? 'closed' : 'open'
                        )
                      }
                      className="admin-primary-btn"
                    >
                      {kitchenOpen ? 'Close Kitchen' : 'Open Kitchen'}
                    </button>
                  </div>
                </div>

                <div className="admin-form-grid">
                  {[
                    { key: 'contact_phone', label: 'Support Phone / WhatsApp' },
                    { key: 'max_delivery_radius_km', label: 'Max Delivery Radius (km)' },
                    { key: 'fssai_reg_number', label: 'FSSAI Registration No.' },
                  ].map(({ key, label }) => (
                    <div key={key} className="admin-field">
                      <label htmlFor={`setting-${key}`} className="admin-label">
                        {label}
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`setting-${key}`}
                          type="text"
                          value={settingsMap[key] || ''}
                          onChange={(e) =>
                            setSettingsMap((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="admin-input"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateSetting(key, settingsMap[key] || '')}
                          className="admin-secondary-btn shrink-0"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : activeTab === 'catalog' ? (
            /* TAB 2: SEPARATE FOOD CATALOG (Add, Upload Image to Cloudinary, Edit, Delete) */
            <div className="admin-grid-2">
              <div className="lg:col-span-5">
                <form onSubmit={handleSaveDish} className="admin-card">
                  <div className="admin-card-head">
                    <div className="flex items-center gap-2">
                      <ChefHat className="w-4 h-4 text-terracotta-500" />
                      <h2 className="admin-card-title">
                        {editingItemId ? 'Edit Dish in Catalog' : 'Add Dish to Catalog'}
                      </h2>
                    </div>
                    {editingItemId && (
                      <button
                        type="button"
                        onClick={resetDishForm}
                        className="admin-secondary-btn"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label htmlFor="dish-name" className="admin-label">
                        Dish Name *
                      </label>
                      <input
                        id="dish-name"
                        type="text"
                        value={dishForm.name}
                        onChange={(e) =>
                          setDishForm((f) => ({ ...f, name: e.target.value }))
                        }
                        placeholder="e.g., Gutti Vankaya Curry & Rice"
                        className="admin-input"
                      />
                    </div>

                    <div className="admin-field">
                      <label htmlFor="dish-cat" className="admin-label">
                        Category *
                      </label>
                      <select
                        id="dish-cat"
                        value={dishForm.category}
                        onChange={(e) =>
                          setDishForm((f) => ({ ...f, category: e.target.value }))
                        }
                        className="admin-select capitalize"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="admin-field">
                      <label htmlFor="dish-price" className="admin-label">
                        Base Price (₹) *
                      </label>
                      <input
                        id="dish-price"
                        type="number"
                        min="1"
                        step="1"
                        value={dishForm.base_price}
                        onChange={(e) =>
                          setDishForm((f) => ({ ...f, base_price: e.target.value }))
                        }
                        placeholder="80"
                        className="admin-input"
                      />
                    </div>

                    <div className="admin-field">
                      <label htmlFor="dish-portion" className="admin-label">
                        Portion Size
                      </label>
                      <input
                        id="dish-portion"
                        type="text"
                        value={dishForm.portion_size}
                        onChange={(e) =>
                          setDishForm((f) => ({ ...f, portion_size: e.target.value }))
                        }
                        placeholder="Serves 1 (650g)"
                        className="admin-input"
                      />
                    </div>
                  </div>

                  <div className="admin-field">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="dish-desc" className="admin-label">
                        Description / Included Items &amp; Quantities
                      </label>
                      <span className="text-[10px] font-semibold text-espresso-700/70">
                        Press Enter for each new item
                      </span>
                    </div>
                    <textarea
                      id="dish-desc"
                      rows={4}
                      value={dishForm.description}
                      onChange={(e) =>
                        setDishForm((f) => ({ ...f, description: e.target.value }))
                      }
                      placeholder={
                        'White Rice - 450g\nAndhra Pappu - 150ml\nDrumstick Sambar - 150ml\nGhee & Crispy Appadam'
                      }
                      className="admin-textarea"
                    />
                  </div>

                  {/* Dish Image Upload to Cloudinary / Storage + URL */}
                  <div className="admin-field">
                    <span className="admin-label">Dish Photo (Saved in Cloudinary)</span>
                    <div className="flex items-center gap-3 mt-1.5">
                      {dishForm.image_url.trim() ? (
                        <img
                          src={resolveMediaUrl(dishForm.image_url)}
                          alt="Dish preview"
                          className="w-14 h-14 rounded-2xl object-contain bg-white border border-cream-200 p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-cream-100 border border-dashed border-cream-200 flex items-center justify-center text-espresso-700/45 shrink-0">
                          <Utensils className="w-5 h-5" />
                        </div>
                      )}

                      <div className="flex-1 space-y-2 min-w-0">
                        <label className="admin-upload-btn">
                          <Upload className="w-3.5 h-3.5" />
                          Upload Dish Photo
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleImageFileUpload}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="text"
                          value={dishForm.image_url}
                          onChange={(e) =>
                            setDishForm((f) => ({ ...f, image_url: e.target.value }))
                          }
                          placeholder="Uploaded image URL or paste https://..."
                          className="admin-input"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-espresso-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dishForm.is_veg}
                        onChange={(e) =>
                          setDishForm((f) => ({ ...f, is_veg: e.target.checked }))
                        }
                        className="accent-sage-600 w-4 h-4"
                      />
                      Pure Vegetarian Dish
                    </label>

                    <button type="submit" disabled={isBusy} className="admin-primary-btn">
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : editingItemId ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      {editingItemId ? 'Update Dish' : 'Save Dish to Catalog'}
                    </button>
                  </div>
                </form>
              </div>

              <div className="lg:col-span-7">
                <div className="admin-card">
                  <div className="admin-card-head">
                    <div>
                      <h2 className="admin-card-title">
                        All Database Dishes ({catalog.length})
                      </h2>
                      <p className="text-xs text-espresso-700 mt-0.5">
                        Edit, hide/restore, or permanently delete recipes in your catalog.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('specials')}
                      className="admin-secondary-btn"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-terracotta-500" />
                      Manage Table Specials →
                    </button>
                  </div>

                  <div className="admin-list-scroll">
                    {catalog.map((item) => (
                      <div
                        key={item.id}
                        data-inactive={!item.is_active}
                        className="admin-item-row"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveMediaUrl(item.image_url)}
                            alt={item.name}
                            className="admin-item-thumb"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-espresso-900 truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-espresso-700 capitalize">
                              {item.category} • {item.is_veg ? 'Veg' : 'Non-Veg'} • Base ₹
                              {item.base_price}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditDish(item)}
                            aria-label={`Edit ${item.name}`}
                            className="admin-icon-btn"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleCatalogActive(item)}
                            className="admin-secondary-btn"
                          >
                            {item.is_active ? 'Hide' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handlePermanentDeleteDish(item)}
                            aria-label={`Delete ${item.name} permanently`}
                            className="admin-icon-btn"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-600" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : activeTab === 'specials' ? (
            /* TAB 3: TABLE SPECIALS (MAX 6 BOWLS ON OAK TABLE) & DAILY MENU ITEMS */
            <div className="admin-grid-2">
              {/* LEFT: 3D Oak Table Specials Picker (Strictly Max 6, No Table 2) */}
              <div className="lg:col-span-6 space-y-6">
                <div className="admin-card">
                  <div className="admin-card-head">
                    <div>
                      <h2 className="admin-card-title">
                        3D Table Specials ({specialItemsList.length} / {MAX_TABLE_BOWLS})
                      </h2>
                      <p className="text-xs text-espresso-700 mt-0.5">
                        Only these 5–6 special bowls appear on the customer 3D oak table. All
                        other dishes appear cleanly in the Complete Menu section below it.
                      </p>
                    </div>
                  </div>

                  {specialItemsList.length === 0 ? (
                    <div className="p-5 rounded-2xl border border-dashed border-cream-200 bg-white/70 text-xs text-espresso-700">
                      No custom Table Specials pinned yet (defaulting to the first 6 dishes).
                      Click <strong>+ Put on Table</strong> below to pick your 5–6 featured bowls!
                    </div>
                  ) : (
                    <div className="admin-table-slots-grid">
                      {specialItemsList.map((sp) => (
                        <div key={sp.id} className="admin-special-slot-card">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={resolveMediaUrl(sp.image_url)}
                              alt={sp.name}
                              className="w-11 h-11 rounded-xl object-contain bg-cream-100 p-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-espresso-900 truncate">
                                {sp.name}
                              </p>
                              <p className="text-[11px] text-terracotta-600 font-semibold">
                                ₹{sp.base_price}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleTableSpecial(sp)}
                            aria-label={`Remove ${sp.name} from table`}
                            className="admin-icon-btn shrink-0"
                          >
                            <X className="w-3.5 h-3.5 text-red-600" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Picker from Active Catalog */}
                  <div className="pt-3 border-t border-cream-200 space-y-2">
                    <p className="admin-label">
                      Add / Remove Bowls from Your Catalog onto the 3D Table
                    </p>
                    <div className="admin-list-scroll max-h-72">
                      {catalog
                        .filter((c) => c.is_active)
                        .map((item) => {
                          const onTable = tableSpecialIds.includes(item.id);
                          const isScheduled = scheduledByItemId.has(item.id);
                          return (
                            <div key={item.id} className="admin-item-row">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={resolveMediaUrl(item.image_url)}
                                  alt={item.name}
                                  className="w-10 h-10 rounded-xl object-contain bg-cream-100 p-0.5 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-espresso-900 truncate">
                                    {item.name}
                                  </p>
                                  <p className="text-[11px] text-espresso-700 capitalize">
                                    {item.category} • ₹{item.base_price}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {onTable ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleToggleTableSpecial(item)}
                                    className="admin-remove-btn"
                                  >
                                    Remove Table
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy || tableSpecialIds.length >= MAX_TABLE_BOWLS}
                                    onClick={() => handleToggleTableSpecial(item)}
                                    className="admin-special-pill"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    Put on Table
                                  </button>
                                )}

                                {!isScheduled && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handlePublishToDay(item)}
                                    className="admin-secondary-btn"
                                  >
                                    + Menu
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT: All Published Menu Items for Selected Date (Complete Menu Section) */}
              <div className="lg:col-span-6">
                <div className="admin-card">
                  <div className="admin-card-head">
                    <div>
                      <h2 className="admin-card-title">
                        All Dishes Published ({dailyMenu.length})
                      </h2>
                      <p className="text-xs text-espresso-700 mt-0.5">
                        Non-table dishes automatically appear in the Full Menu section below the
                        table for {scheduleDate}.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-terracotta-500" />
                      <input
                        type="date"
                        value={scheduleDate}
                        onChange={(e) => e.target.value && handleDateChange(e.target.value)}
                        className="admin-inline-num w-auto px-3"
                      />
                    </div>
                  </div>

                  {dailyMenu.length === 0 ? (
                    <div className="py-12 text-center rounded-2xl border border-dashed border-cream-200 bg-white/70 space-y-1">
                      <p className="text-sm font-bold text-espresso-900">
                        No dishes scheduled for {scheduleDate} yet
                      </p>
                      <p className="text-xs text-espresso-700">
                        Click <strong>+ Menu</strong> or <strong>Put on Table</strong> on the left
                        to publish dishes for {scheduleDate}.
                      </p>
                    </div>
                  ) : (
                    <div className="admin-list-scroll">
                      {dailyMenu.map((dish) => {
                        const draft = dailyDrafts[dish.menuAvailabilityId] || {
                          price: String(dish.price),
                          available_quantity: String(dish.availableQuantity),
                        };
                        const isSpecialOnTable = tableSpecialIds.includes(dish.menuItemId);

                        return (
                          <div key={dish.menuAvailabilityId} className="admin-item-row">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={resolveMediaUrl(dish.imageUrl)}
                                alt={dish.name}
                                className="admin-item-thumb"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-sm font-bold text-espresso-900 truncate">
                                    {dish.name}
                                  </p>
                                  {isSpecialOnTable && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-terracotta-500/12 text-terracotta-600 shrink-0">
                                      On Table
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-espresso-700 capitalize">
                                  {dish.category} • {dish.isVeg ? 'Pure Veg' : 'Non-Veg'}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <div>
                                <span className="text-[10px] font-bold text-espresso-700 block">
                                  Price ₹
                                </span>
                                <input
                                  type="number"
                                  min="1"
                                  value={draft.price}
                                  onChange={(e) =>
                                    setDailyDrafts((prev) => ({
                                      ...prev,
                                      [dish.menuAvailabilityId]: {
                                        ...draft,
                                        price: e.target.value,
                                      },
                                    }))
                                  }
                                  className="admin-inline-num"
                                />
                              </div>

                              <div>
                                <span className="text-[10px] font-bold text-espresso-700 block">
                                  Bowls Left
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  value={draft.available_quantity}
                                  onChange={(e) =>
                                    setDailyDrafts((prev) => ({
                                      ...prev,
                                      [dish.menuAvailabilityId]: {
                                        ...draft,
                                        available_quantity: e.target.value,
                                      },
                                    }))
                                  }
                                  className="admin-inline-num"
                                />
                              </div>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateDailyRow(dish.menuAvailabilityId)}
                                className="admin-primary-btn mt-3"
                              >
                                Save
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleRemoveFromDay(dish.menuAvailabilityId, dish.name)
                                }
                                aria-label={`Remove ${dish.name} from ${scheduleDate}`}
                                className="admin-icon-btn mt-3"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'orders' ? (
            <AdminOrdersTab token={token} />
          ) : activeTab === 'areas' ? (
            <AdminOperationsTab token={token} onScheduleMutated={onMenuMutated} />
          ) : (
            <AdminInsightsTab token={token} />
          )}
        </div>
      </main>
    </div>
  );
}
