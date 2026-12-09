/**
 * src/components/SubscriptionsSection.jsx
 * ----------------------------------------------------
 * Storefront Meal Plans Showcase (#plans):
 * Displays 6-day / 26-day homestyle meal plans fetched from /subscription-plans
 * with clear per-meal value and one-click subscribe / manage active plans.
 */

import { CalendarCheck2, Check, Repeat } from 'lucide-react';
import '../styles/subscriptionsSection.css';

export default function SubscriptionsSection({
  plans,
  isAuthenticated,
  onSelectPlan,
  onOpenMyPlans,
}) {
  if (!plans || plans.length === 0) return null;

  return (
    <section id="plans" className="subs-section">
      <div className="subs-container">
        <div className="subs-header">
          <div>
            <p className="subs-eyebrow">Daily Meal Plans</p>
            <h2 className="subs-title">Homemade Meal Subscriptions</h2>
            <p className="subs-sub">
              Save on everyday lunches &amp; dinners. Pause anytime when traveling or skip a day
              without losing any meals from your balance.
            </p>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={onOpenMyPlans}
              className="subs-manage-btn"
            >
              <Repeat className="w-3.5 h-3.5 text-terracotta-500" />
              Manage My Active Plans
            </button>
          )}
        </div>

        <div className="subs-grid">
          {plans.map((plan, idx) => {
            const perMeal = Math.round(Number(plan.price) / Math.max(plan.meals_count, 1));
            const isPopular = idx === 1 || plan.meals_count === 26;

            return (
              <article
                key={plan.id}
                data-featured={isPopular}
                className="subs-plan-card"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="subs-badge">
                      <CalendarCheck2 className="w-3 h-3" />
                      {plan.meals_count} Meals • {plan.validity_days} Days
                    </span>
                    {isPopular && (
                      <span className="text-[11px] font-bold text-sage-600">
                        Most Popular
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-xl font-semibold text-espresso-900">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-espresso-700 mt-1 leading-relaxed">
                      {plan.description}
                    </p>
                  </div>

                  <div className="pt-1">
                    <span className="font-display text-3xl font-bold text-espresso-900">
                      ₹{plan.price}
                    </span>
                    <span className="text-xs font-semibold text-terracotta-600 ml-2">
                      (₹{perMeal} / meal)
                    </span>
                  </div>

                  <ul className="subs-perks">
                    <li className="subs-perk-row">
                      <Check className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                      {plan.meals_per_day} fresh meal{plan.meals_per_day > 1 ? 's' : ''} per day
                    </li>
                    <li className="subs-perk-row">
                      <Check className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                      Skip a day or pause plan anytime
                    </li>
                    <li className="subs-perk-row">
                      <Check className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                      Fixed PG / Hostel / Office drop
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPlan(plan)}
                  className="subs-cta-btn"
                >
                  Subscribe to Plan
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

