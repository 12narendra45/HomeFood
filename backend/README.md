# 🍲 HomeFood Complete Backend Architecture & API Specification

> **Business Domain:** Homemade Food Pre-Order & Subscription Service for PG Residents, Hostel Students & Working Professionals (Vijayawada Pilot).  
> **Tech Stack:** Node.js, Express.js 5, Supabase (PostgreSQL), JWT Authentication.

---

## 🧭 Answer: "Is this all?"

### **YES!**
Your 11-module breakdown is a **complete, production-grade, end-to-end architecture** that covers the entire lifecycle of a food delivery & subscription business:

1. **Authentication** (Mobile OTP, JWT, stateless security)
2. **Customer Profiles & Addresses** (PG/Hostel drop addresses)
3. **Delivery Areas & Slots** (Vijayawada pilot cluster restrictions + 60–90 min cutoffs)
4. **Master Menu & Daily Availability** (Separating recipe catalog from daily schedule & dynamic pricing)
5. **Cart & Checkout** (Server-side price verification — never trust client amounts!)
6. **Order Lifecycle** (From `pending_payment` to `delivered`, with cancellation safeguards)
7. **Payments** (COD & Online Payment Gateways like Razorpay, Webhooks, Refunds)
8. **Subscriptions** (26-day meal commitments, skip/pause logic that preserves meal balances)
9. **Kitchen Management** (Dish-level production summaries for zero food waste)
10. **Delivery Management** (Driver assignment, route status tracking)
11. **Admin Dashboard & Operations** (Sales analytics, expense tracking, business settings)

### 3 Small Additions We Built In to Make It 100% Complete:
- **Role-Based Access Control (RBAC):** Middleware (`authMiddleware.js`) supporting 4 roles: `customer`, `admin`, `kitchen_staff`, `delivery_staff`.
- **Pre-Order Cutoff & Capacity Checks:** Built directly into `/checkout/validate` and `/orders` so kitchen cannot be overwhelmed.
- **Customer Feedback & Ratings:** Customer review mechanism after meal delivery.

---

## 📁 Clean, Minimal Folder Structure

```text
backend/
├── config/
│   └── supabase.js             # Supabase PostgreSQL singleton client
├── controllers/
│   ├── authController.js       # 1. OTP, JWT, Refresh Token, Profile
│   ├── userController.js       # 2. Customer Profile & Addresses CRUD
│   ├── serviceAreaController.js# 3. Delivery Areas & Delivery Slots (Customer & Admin)
│   ├── menuController.js       # 4. Master Food Catalog & Daily Availability (Customer & Admin)
│   ├── checkoutController.js   # 5. Cart Quote & Validation (Calculates prices server-side)
│   ├── orderController.js      # 6. Orders CRUD, Tracking, Cancel, Admin Orders
│   ├── paymentController.js    # 7. Payment Creation, Verification, Webhooks, Refunds
│   ├── subscriptionController.js # 8. Plans, Purchases, Pause, Resume, Skip, Admin
│   ├── kitchenController.js    # 9. Kitchen Queue, Cook Dish Summary, Preparation Status
│   ├── deliveryController.js   # 10. Driver Assignments & Status
│   └── adminController.js      # 11. Dashboard Analytics, Customers, Sales, Expenses, Settings
├── middlewares/
│   ├── authMiddleware.js       # JWT Verification & Role-Based Access Control (RBAC)
│   └── errorHandler.js         # Async error wrapper & centralized JSON error responses
├── routes/
│   ├── authRoutes.js           # /auth/*
│   ├── userRoutes.js           # /users/*
│   ├── serviceAreaRoutes.js    # /service-areas/* & /delivery-slots/*
│   ├── menuRoutes.js           # /menu/*
│   ├── checkoutRoutes.js       # /checkout/*
│   ├── orderRoutes.js          # /orders/*
│   ├── paymentRoutes.js        # /payments/* & /webhooks/*
│   ├── subscriptionRoutes.js   # /subscriptions/* & /subscription-plans
│   ├── kitchenRoutes.js        # /kitchen/*
│   ├── deliveryRoutes.js       # /delivery/*
│   └── adminRoutes.js          # /admin/* (consolidated admin management)
├── schema.sql                  # Complete PostgreSQL schema (tables, foreign keys, seeds)
├── .env                        # Local environment variables
├── .env.example
├── package.json
└── server.js                   # Application entry point
```

---

## 🚀 How to Set Up & Run

### 1. Database Setup in Supabase
1. Open your [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to the **SQL Editor** tab on the left.
3. Open `backend/schema.sql`, copy all text, paste it into the editor, and click **Run**.
4. All tables, sample users (Admin, Cook, Delivery, Customer), areas, slots, menus, and plans will be created.

### 2. Start the Backend Server
```bash
cd backend
npm run dev
```

Visit:
- Root API Directory: `http://localhost:5000/`
- Health Check: `http://localhost:5000/api/health`
- Today's Menu: `http://localhost:5000/menu`
- Cook's Production Tally: `http://localhost:5000/kitchen/production-summary`

---

## 📡 Complete 11-Module API Reference

### 1. Authentication APIs (`/auth`)
| Method | Endpoint | Purpose | Header |
|---|---|---|---|
| `POST` | `/auth/send-otp` | Send random 4-digit OTP to mobile number | Public |
| `POST` | `/auth/verify-otp` | Verify OTP & return JWT + user profile | Public |
| `POST` | `/auth/refresh-token`| Generate fresh JWT | Public |
| `POST` | `/auth/logout` | Client logout | Public |
| `GET` | `/auth/me` | Get logged-in user details | `Bearer <token>` |

### 2. Customer Profile & Address APIs (`/users`)
| Method | Endpoint | Purpose | Header |
|---|---|---|---|
| `GET` | `/users/profile` | Get customer profile | `Bearer <token>` |
| `PATCH`| `/users/profile` | Update name, email | `Bearer <token>` |
| `GET` | `/users/addresses` | Get saved addresses (PG/Hostel) | `Bearer <token>` |
| `POST` | `/users/addresses` | Add new delivery address | `Bearer <token>` |
| `PATCH`| `/users/addresses/:id`| Update address | `Bearer <token>` |
| `DELETE`| `/users/addresses/:id`| Delete address | `Bearer <token>` |

### 3. Delivery Areas & Time-Slots (`/service-areas` & `/delivery-slots`)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/service-areas` | Get serviceable clusters (Benz Circle, etc.) |
| `GET` | `/service-areas/check?pincode=520010` | Check if address is serviceable & get delivery fee |
| `GET` | `/delivery-slots` | Get available slots with cutoff times |
| `GET` | `/delivery-slots/:id` | Get single slot details |

### 4. Menu & Food APIs (`/menu`)
> **Key Architecture Decision:** Food items and daily availability are stored separately!
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/menu` | Available menu (defaults to today; supports `?date=YYYY-MM-DD`, `?category=`, `?is_veg=`) |
| `GET` | `/menu/categories` | Food categories (Breakfast, Lunch, Dinner, Special) |
| `GET` | `/menu/:id` | Get food item details |

### 5. Cart & Checkout APIs (`/checkout`)
> **Security Rule:** The backend calculates price from the database. Client amounts are never trusted!
| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/checkout/quote` | Calculates item total, delivery fee, and final amount |
| `POST` | `/checkout/validate` | Validates serviceable area, slot cutoff, and stock availability |

### 6. Order APIs (`/orders`)
| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/orders` | Place a new pre-order |
| `GET` | `/orders` | Customer's order history |
| `GET` | `/orders/:id` | Get specific order with all line items |
| `POST` | `/orders/:id/cancel` | Cancel order (allowed before cutoff/cooking) |
| `GET` | `/orders/:id/tracking` | Live order progression stepper |

### 7. Payment APIs (`/payments` & `/webhooks`)
| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/payments/create-order` | Create payment gateway order (or COD) |
| `POST` | `/payments/verify` | Verify gateway payment signature |
| `GET` | `/payments/:id` | Get payment details |
| `POST` | `/webhooks/payments` | Webhook receiver for payment gateway events |

### 8. Subscription APIs (`/subscriptions` & `/subscription-plans`)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/subscription-plans` | Get 26-day meal plan options |
| `GET` | `/subscriptions/my` | Customer's active subscription plans |
| `POST` | `/subscriptions` | Purchase a subscription |
| `GET` | `/subscriptions/:id` | Subscription details |
| `POST` | `/subscriptions/:id/pause` | Pause subscription |
| `POST` | `/subscriptions/:id/resume`| Resume subscription |
| `POST` | `/subscriptions/:id/skip` | Skip a day without losing remaining meals |
| `GET` | `/subscriptions/:id/history`| Usage audit log |

### 9. Kitchen Management APIs (`/kitchen`)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/kitchen/orders` | Orders needing preparation (`confirmed`, `preparing`) |
| `GET` | `/kitchen/production-summary` | Aggregated dish quantity totals for the cook |
| `GET` | `/kitchen/orders/:id` | Order details for kitchen |
| `PATCH`| `/kitchen/orders/:id/status` | Update status (`confirmed` ➔ `preparing` ➔ `ready_for_delivery`) |

**Production Summary Example Response:**
```json
{
  "date": "2026-11-25",
  "slot_id": "All Slots",
  "totalDishesToPrepare": 35,
  "items": [
    { "foodName": "Regular Andhra Meal", "totalQuantity": 20 },
    { "foodName": "Andhra Chicken Curry Special", "totalQuantity": 15 }
  ]
}
```

### 10. Delivery Management APIs (`/delivery`)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/delivery/my-assignments` | Driver's assigned orders |
| `GET` | `/delivery/assignments/:id` | Assignment details & customer location |
| `PATCH`| `/delivery/assignments/:id/status`| Update delivery status (`picked_up`, `delivered`, `failed`) |

### 11. Admin Management APIs (`/admin`)
| Endpoint | Purpose |
|---|---|
| `GET /admin/dashboard/summary` | Today's sales, active orders, revenue, active subscriptions |
| `POST /admin/service-areas`, `PATCH`, `DELETE` | Manage delivery areas |
| `POST /admin/delivery-slots`, `PATCH`, `DELETE` | Manage delivery slots & cutoff times |
| `POST /admin/menu`, `PATCH`, `DELETE` | Master food item CRUD |
| `POST /admin/menu/availability`, `PATCH`, `DELETE`| Daily menu scheduler & pricing |
| `GET /admin/orders`, `GET /admin/orders/today` | View all customer orders |
| `PATCH /admin/orders/:id/status`, `POST cancel` | Update status or cancel order |
| `POST /admin/payments/:id/refund` | Process customer refund |
| `POST /admin/subscription-plans`, `GET /admin/subscriptions` | Manage meal plans & subscriptions |
| `POST /admin/delivery/assignments` | Assign order to delivery driver |
| `GET /admin/customers`, `GET /admin/customers/:id` | Customer details & order history |
| `GET /admin/reports/sales`, `GET /admin/reports/products` | Sales & best-selling food analytics |
| `GET /admin/expenses`, `POST`, `PATCH`, `DELETE` | Grocery & operational cost tracking |
| `GET /admin/settings`, `PATCH /admin/settings` | Kitchen open/close & operational settings |

---

## 🎯 Interview Preparation Guide

### 1. "How would you explain this project in 30 seconds?"
> *"I designed and built the complete backend for **HomeFood**, a demand-driven homemade food pre-order and subscription platform for PG residents and working professionals.  
> Unlike traditional food apps where restaurants cook speculatively leading to 20–30% food waste, our model enforces advance pre-orders with strict 60–90 minute cutoff times.  
> I implemented 11 micro-modules using **Node.js, Express, and Supabase (PostgreSQL)**, covering mobile OTP auth, daily menu scheduling, server-side price verification, subscription balance tracking with skip/pause flexibility, cook production tallies, and delivery route batching."*

### 2. "Why did you separate `menu_items` and `menu_availability`?"
> *"Because in a home-kitchen business, the recipe catalog is stable (e.g., Andhra Chicken Curry), but its day-to-day schedule and pricing fluctuate.  
> If we combined them into a single table, the admin would either have to duplicate recipes or rewrite price and quantity every single morning.  
> By separating `menu_items` (master catalog) from `menu_availability` (calendar schedule), the kitchen can plan rotating weekly menus with dynamic pricing and portion caps without touching recipe definitions."*

### 3. "Why does the backend calculate the quote rather than taking the frontend's price?"
> *"Client-side prices can be tampered with in transit or modified in the browser DevTools (e.g., changing ₹120 to ₹1).  
> In our `/checkout/quote` endpoint, the backend fetches the authoritative price from PostgreSQL, computes subtotals, checks the delivery area pincode for delivery charges, and returns the validated total. The frontend only displays this price."*
