/**
 * src/components/FullMenuSection.jsx
 * ----------------------------------------------------
 * Dedicated Complete Menu Section (#full-menu) displayed cleanly
 * below the 6-bowl 3D Oak Table Specials section (#menu).
 */

import { useState } from 'react';
import { Loader2, Minus, Plus, Search, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import DishDescription from './DishDescription';
import '../styles/fullMenuSection.css';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'special', label: 'Specials' },
  { id: 'snack', label: 'Snacks' },
];

const GROUP_SECTIONS = [
  { id: 'breakfast', title: 'Homestyle Tiffins & Breakfast' },
  { id: 'lunch', title: 'Wholesome Lunch & Andhra Meals' },
  { id: 'dinner', title: 'Comforting Dinner Bowls' },
  { id: 'special', title: 'Signature & Meat Specials' },
  { id: 'snack', title: 'Crispy Snacks & Quick Bites' },
];

function DishGridCard({ dish, cartItem, isTableSpecial, onAddToCart, onUpdateQty }) {
  return (
    <article className="fullmenu-card">
      <div className="fullmenu-media-stage">
        <div className="fullmenu-badges-top">
          <span data-veg={dish.isVeg} className="fullmenu-veg-badge">
            <span
              className={`w-2 h-2 rounded-full ${
                dish.isVeg ? 'bg-sage-600' : 'bg-red-600'
              }`}
            />
            {dish.isVeg ? 'Pure Veg' : 'Non-Veg'}
          </span>

          {isTableSpecial && (
            <span className="fullmenu-special-tag">Table Special</span>
          )}
        </div>

        <img
          src={dish.imageUrl}
          alt={dish.name}
          loading="lazy"
          className="fullmenu-dish-img"
        />
      </div>

      <div className="fullmenu-card-body">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="fullmenu-cat-tag">{dish.category}</span>
            <span className="text-[11px] font-semibold text-espresso-700/75">
              {dish.portionSize}
            </span>
          </div>

          <h3 className="font-display text-xl font-semibold text-espresso-900 leading-snug">
            {dish.name}
          </h3>
          <DishDescription text={dish.description} compact />
        </div>

        <div className="fullmenu-card-footer">
          <div>
            <span className="font-display text-2xl font-bold text-espresso-900">
              ₹{dish.price}
            </span>
            <span className="text-[11px] font-semibold text-sage-600 block">
              {dish.availableQuantity} portions left
            </span>
          </div>

          {cartItem ? (
            <div className="fullmenu-qty-pill">
              <button
                type="button"
                onClick={() =>
                  onUpdateQty(dish.menuAvailabilityId, cartItem.quantity - 1)
                }
                aria-label={`Decrease ${dish.name}`}
                className="fullmenu-qty-btn"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span>{cartItem.quantity}</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateQty(dish.menuAvailabilityId, cartItem.quantity + 1)
                }
                aria-label={`Increase ${dish.name}`}
                className="fullmenu-qty-btn"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAddToCart(dish)}
              className="fullmenu-add-btn"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function FullMenuSection({
  allItems,
  remainingItems,
  specialIds,
  dataSource = 'api',
  cart,
  onAddToCart,
  onUpdateQty,
}) {
  const [scopeChoice, setScopeChoice] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const hasItems = allItems.length > 0;
  const scope = remainingItems.length > 0 ? scopeChoice : 'all';
  const baseList =
    scope === 'more' && remainingItems.length > 0 ? remainingItems : allItems;

  const visibleItems = baseList.filter((item) => {
    if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
    if (vegOnly && !item.isVeg) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${item.name || ''} ${item.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <section id="full-menu" className="fullmenu-section">
      <div className="fullmenu-container">
        <div className="fullmenu-header">
          <div>
            <p className="fullmenu-eyebrow">Fresh Kitchen Menu</p>
            <h2 className="fullmenu-title">
              {scope === 'more' && remainingItems.length > 0
                ? 'More Homestyle Dishes'
                : 'Complete Kitchen Menu'}
            </h2>
            <p className="fullmenu-sub">
              Pre-order everyday Andhra meals, tiffins, curries &amp; combos cooked fresh after
              confirmation.
            </p>
          </div>

          {remainingItems.length > 0 && (
            <div className="fullmenu-cat-row">
              <button
                type="button"
                data-active={scope === 'all'}
                onClick={() => setScopeChoice('all')}
                className="fullmenu-cat-btn"
              >
                All Menu ({allItems.length})
              </button>
              <button
                type="button"
                data-active={scope === 'more'}
                onClick={() => setScopeChoice('more')}
                className="fullmenu-cat-btn"
              >
                More Dishes ({remainingItems.length})
              </button>
            </div>
          )}
        </div>

        {!hasItems ? (
          <div className="fullmenu-empty-card">
            <div className="fullmenu-empty-icon">
              {dataSource === 'loading' ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <UtensilsCrossed className="w-6 h-6" />
              )}
            </div>
            <h3 className="fullmenu-empty-title">
              {dataSource === 'loading'
                ? 'Loading kitchen menu...'
                : 'No items available in menu'}
            </h3>
            <p className="fullmenu-empty-text">
              {dataSource === 'loading'
                ? 'Fetching freshly prepared homestyle dishes from our kitchen.'
                : 'No dishes have been published to the menu yet. Please check back shortly or explore our meal plans below.'}
            </p>
          </div>
        ) : (
          <>
            {/* Category + Veg + Search Filter Bar */}
            <div className="fullmenu-toolbar">
          <div className="fullmenu-cat-row">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                data-active={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className="fullmenu-cat-btn"
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="fullmenu-controls">
            <button
              type="button"
              data-active={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
              className="fullmenu-veg-btn"
            >
              <span className="w-2 h-2 rounded-full bg-sage-600" />
              Pure Veg
            </button>

            <div className="fullmenu-search-wrap">
              <Search className="w-3.5 h-3.5 text-espresso-700/60 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes..."
                className="fullmenu-search-input"
              />
            </div>
          </div>
        </div>

        {/* Dishes Card Grid (Grouped cleanly by meal category when viewing All) */}
        {visibleItems.length === 0 ? (
          <div className="py-12 text-center text-sm text-espresso-700 space-y-2">
            <p>No dishes match these filters right now.</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setVegOnly(false);
                setSearchQuery('');
              }}
              className="fullmenu-cat-btn"
              data-active="true"
            >
              Reset Filters
            </button>
          </div>
        ) : selectedCategory === 'all' && !searchQuery.trim() ? (
          <div className="fullmenu-groups">
            {GROUP_SECTIONS.map((group) => {
              const groupItems = visibleItems.filter(
                (item) => item.category === group.id
              );
              if (groupItems.length === 0) return null;

              return (
                <div key={group.id}>
                  <div className="fullmenu-group-head">
                    <h3 className="fullmenu-group-title">{group.title}</h3>
                    <span className="fullmenu-group-count">
                      {groupItems.length}{' '}
                      {groupItems.length === 1 ? 'dish' : 'dishes'}
                    </span>
                  </div>

                  <div className="fullmenu-grid">
                    {groupItems.map((dish) => (
                      <DishGridCard
                        key={dish.menuAvailabilityId}
                        dish={dish}
                        cartItem={cart.find(
                          (c) => c.menuAvailabilityId === dish.menuAvailabilityId
                        )}
                        isTableSpecial={specialIds.has(dish.menuAvailabilityId)}
                        onAddToCart={onAddToCart}
                        onUpdateQty={onUpdateQty}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="fullmenu-grid">
            {visibleItems.map((dish) => (
              <DishGridCard
                key={dish.menuAvailabilityId}
                dish={dish}
                cartItem={cart.find(
                  (c) => c.menuAvailabilityId === dish.menuAvailabilityId
                )}
                isTableSpecial={specialIds.has(dish.menuAvailabilityId)}
                onAddToCart={onAddToCart}
                onUpdateQty={onUpdateQty}
              />
            ))}
          </div>
        )}
          </>
        )}
      </div>
    </section>
  );
}
