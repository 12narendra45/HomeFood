# 🎓 HomeFood Backend: Master Interview Preparation Guide

> This comprehensive document is organized **file by file** so you can review each module, understand the underlying architectural decisions, and confidently explain your code to any technical interviewer or hiring manager.

---

## 📌 Table of Contents

1. [The 30-Second Elevator Pitch (Start Every Interview Here)](#1-the-30-second-elevator-pitch)
2. [High-Level Architecture & Pattern](#2-high-level-architecture--pattern)
3. [File-by-File Breakdown & Interview Q&A](#3-file-by-file-breakdown--interview-qa)
   - [server.js](#-serverjs)
   - [config/supabase.js](#-configsupabasejs)
   - [middlewares/authMiddleware.js](#-middlewaresauthmiddlewarejs)
   - [middlewares/errorHandler.js](#-middlewareserrorhandlerjs)
   - [controllers/authController.js](#-controllersauthcontrollerjs)
   - [controllers/userController.js](#-controllersusercontrollerjs)
   - [controllers/serviceAreaController.js](#-controllersserviceareacontrollerjs)
   - [controllers/menuController.js](#-controllersmenucontrollerjs)
   - [controllers/checkoutController.js](#-controllerscheckoutcontrollerjs)
   - [controllers/orderController.js](#-controllersordercontrollerjs)
   - [controllers/paymentController.js](#-controllerspaymentcontrollerjs)
   - [controllers/subscriptionController.js](#-controllerssubscriptioncontrollerjs)
   - [controllers/kitchenController.js](#-controllerskitchencontrollerjs)
   - [controllers/deliveryController.js](#-controllersdeliverycontrollerjs)
   - [controllers/adminController.js](#-controllersadmincontrollerjs)
   - [schema.sql](#-schemasql)
4. [System Design & Scaling Questions](#4-system-design--scaling-questions)

---

## 1. The 30-Second Elevator Pitch

> **Interviewer:** *"Can you tell me about this project and what problem it solves?"*

**Your Answer:**
> *"I developed the backend for **HomeFood**, a demand-driven homemade meal pre-order and subscription platform specifically designed for PG hostelers and office employees in Vijayawada.  
> In standard restaurant models, 20% to 30% of cooked food is thrown away every day because kitchens cook speculatively. Meanwhile, PG residents suffer from repetitive and oily mess food.  
> We solved both problems through a **Zero-Wastage Pre-Order Architecture**: meals are cooked only upon confirmed advance orders with strict 60–90 minute cutoff times.  
> I built the complete backend using **Node.js, Express, and Supabase (PostgreSQL)**, featuring mobile OTP login, dynamic menu scheduling, server-side price verification, flexible subscription balance tracking, and a kitchen production tally that aggregates exact cooking batches for the chef."*

---

## 2. High-Level Architecture & Pattern

> **Interviewer:** *"What architectural pattern did you choose for the backend and why?"*

**Your Answer:**
> *"I adopted a **Layered MVC / Controller-Route architecture**:  
> - **Routes (`routes/`):** Solely responsible for mapping HTTP methods (GET, POST, PATCH, DELETE) and URL paths.  
> - **Controllers (`controllers/`):** Responsible for request parsing, input validation, executing business logic (such as cutoff checks and price computations), interacting with the database, and sending HTTP responses.  
> - **Middlewares (`middlewares/`):** Handle cross-cutting concerns like stateless JWT authentication, Role-Based Access Control (RBAC), and centralized error handling.  
> - **Configuration (`config/`):** Centralizes external connections like the Supabase PostgreSQL singleton.  
> 
> I deliberately avoided overengineering the project with unnecessary microservices or abstract repository layers because this clean modular monolith ensures high maintainability, zero cognitive overhead, and fast execution."*

---

## 3. File-by-File Breakdown & Interview Q&A

---

### 📄 `server.js`
*Path: `backend/server.js`*

#### What It Does:
The entry point of the Express application. It initializes middleware (CORS, JSON body parser, request logger), mounts all 11 feature routes, sets up a public health check endpoint, registers the 404 fallback handler, and attaches the global centralized error handler before starting the HTTP listener.

#### Architectural Rationale:
Separation of Concerns. The server file only wires modules together. It contains zero database queries and zero business logic.

#### Likely Interview Questions:
- **Q: Why do you place `errorHandler` after all `app.use(routes)` instead of at the top?**  
  *Answer:* *"In Express, middleware executes sequentially. An error-handling middleware has 4 arguments `(err, req, res, next)` and only catches errors that occur upstream. If it were mounted at the top, unhandled errors from subsequent route handlers would bypass it completely."*
- **Q: What is the purpose of `express.json()` and `cors()`?**  
  *Answer:* *"`express.json()` parses incoming HTTP requests with JSON payloads and populates `req.body`. `cors()` enables Cross-Origin Resource Sharing so our frontend (running on a different port or domain like React on Vercel) can securely make API requests without being blocked by browser origin policies."*

---

### 📄 `config/supabase.js`
*Path: `backend/config/supabase.js`*

#### What It Does:
Initializes and exports a singleton instance of the `@supabase/supabase-js` client using the Supabase URL and API Key stored in `.env`.

#### Architectural Rationale:
The **Singleton Pattern**. By instantiating the client once in `config/`, every controller imports the exact same connection pool without re-authenticating or consuming excessive database resources.

#### Likely Interview Questions:
- **Q: Why use Supabase instead of a bare PostgreSQL instance or MongoDB?**  
  *Answer:* *"Supabase provides a fully managed PostgreSQL database with instant RESTful SDKs, row-level security capabilities, and relational integrity. Because food orders, line items, and subscriptions have strict relational dependencies (foreign keys, cascade deletes), a relational database like PostgreSQL was far superior to a document store like MongoDB."*
- **Q: Why should database credentials never be hardcoded in this file?**  
  *Answer:* *"Hardcoding keys in source files causes critical security vulnerabilities when committed to public repositories (like GitHub). Storing them in `.env` ensures separation of configuration from code (12-Factor App methodology)."*

---

### 📄 `middlewares/authMiddleware.js`
*Path: `backend/middlewares/authMiddleware.js`*

#### What It Does:
Provides two essential security functions:
1. `protect`: Verifies the incoming `Authorization: Bearer <token>` header, decodes the JWT, and verifies the user exists and is active.
2. `authorize(...roles)`: Implements **Role-Based Access Control (RBAC)** to restrict sensitive endpoints to specific roles (e.g. `'admin'`, `'kitchen_staff'`, `'delivery_staff'`).

#### Architectural Rationale:
Stateless Authentication. The server does not maintain server-side sessions in memory, allowing horizontal scaling across multiple instances without sticky sessions.

#### Likely Interview Questions:
- **Q: What is the difference between Authentication and Authorization?**  
  *Answer:* *"Authentication verifies **who the user is** (via `protect` validating the JWT). Authorization determines **what the user is allowed to do** (via `authorize('admin')` checking if their role has permission to access that endpoint)."*
- **Q: How does `authorize(...roles)` work under the hood?**  
  *Answer:* *"It is a **Higher-Order Function** (a closure). It accepts permitted roles as parameters and returns an Express middleware function `(req, res, next)`. Inside, it inspects `req.user.role` attached by `protect`. If the user's role is not included in the allowed list, it immediately terminates the request with a `403 Forbidden` response."*

---

### 📄 `middlewares/errorHandler.js`
*Path: `backend/middlewares/errorHandler.js`*

#### What It Does:
Contains:
1. `asyncHandler`: A higher-order wrapper around async route handlers.
2. `errorHandler`: The global 4-argument Express error handler.

#### Architectural Rationale:
DRY Principle (Don't Repeat Yourself). Without `asyncHandler`, every controller would require repetitive `try { ... } catch (err) { next(err); }` blocks. An uncaught promise rejection in Express would cause the request to hang or the process to crash.

#### Likely Interview Questions:
- **Q: How does `asyncHandler` eliminate try-catch blocks?**  
  *Answer:* *"It wraps the controller function in `Promise.resolve(fn(req, res, next)).catch(next)`. If any asynchronous operation throws an error or rejects, the `.catch(next)` automatically forwards the error to Express's global error handler without writing manual catch blocks in every controller."*
- **Q: Why hide the error stack trace in production?**  
  *Answer:* *"Exposing stack traces to end users in production reveals internal server file paths, database structure, and library versions, which malicious actors can use to discover vulnerabilities. We only include `stack` when `NODE_ENV === 'development'`."*

---

### 📄 `controllers/authController.js`
*Path: `backend/controllers/authController.js`*

#### What It Does:
Handles mobile OTP generation, OTP verification, user auto-provisioning, JWT issuance with a 7-day expiry, token refresh, and user profile retrieval.

#### Architectural Rationale:
Passwordless Authentication. In modern consumer food delivery applications, users rarely want to remember passwords. Mobile OTP is the standard onboarding flow in India.

#### Likely Interview Questions:
- **Q: How does your OTP verification work?**  
  *Answer:* *"When a user inputs their phone number, `/auth/send-otp` generates a random 4-digit OTP code with a 10-minute expiry timestamp in the database. When the user submits the code to `/auth/verify-otp`, we verify the match and expiration. If valid, we issue a signed JWT containing the user's `id`, `phone`, and `role`."*
- **Q: What is stored inside your JWT payload?**  
  *Answer:* *"Only non-sensitive identifiers: `id`, `phone`, and `role`. We never store passwords or sensitive personal data inside a JWT because the payload is base64-encoded and readable by anyone who inspects the token."*

---

### 📄 `controllers/userController.js`
*Path: `backend/controllers/userController.js`*

#### What It Does:
Manages customer profile updates and full CRUD operations for delivery addresses (Home, PG, Hostel, Office), ensuring customers can set a default address for quick ordering.

#### Architectural Rationale:
Data Isolation & Security. All address queries filter strictly by `user_id = req.user.id`. A customer can never access or delete another customer's saved address.

#### Likely Interview Questions:
- **Q: How do you prevent Horizontal Privilege Escalation in address management?**  
  *Answer:* *"When updating or deleting an address (`/users/addresses/:id`), the database query requires both `id = req.params.id` AND `user_id = req.user.id`. Even if a malicious user guesses another user's address ID, the query will return zero rows and reject the operation."*

---

### 📄 `controllers/serviceAreaController.js`
*Path: `backend/controllers/serviceAreaController.js`*

#### What It Does:
Handles serviceable delivery zones (e.g. Benz Circle, Patamata in Vijayawada) and delivery slots (Breakfast, Lunch, Dinner) with cutoff times and capacity controls.

#### Architectural Rationale:
Pilot Boundary Enforcement. A common failure in new food startups is over-promising delivery across an entire city. This controller guarantees that only addresses within defined pincodes and areas can place orders.

#### Likely Interview Questions:
- **Q: How does `checkServiceArea` protect business unit economics?**  
  *Answer:* *"It validates that the customer's pincode is within our 3–5 km pilot cluster and returns the configured delivery fee. This prevents high-mileage deliveries that would result in financial loss."*

---

### 📄 `controllers/menuController.js`
*Path: `backend/controllers/menuController.js`*

#### What It Does:
Manages the master food catalog (`menu_items`) and daily scheduled menus with dynamic pricing (`menu_availability`).

#### Architectural Rationale:
**Decoupling Catalog from Scheduling.** Food recipes and descriptions are permanent, but pricing and availability vary from day to day (e.g., Chicken Curry served on Wednesdays and Sundays only). Separating them avoids duplicating recipes or constantly editing master records.

#### Likely Interview Questions:
- **Q: Why did you separate `menu_items` and `menu_availability` into two separate database tables?**  
  *Answer:* *"To achieve **First Normal Form (1NF)** and avoid data redundancy. In our home-kitchen model, the recipe for 'Andhra Chicken Curry' does not change, but whether it is offered today, its available portion count, and its price can change daily. By joining `menu_availability` with `menu_items`, we can schedule weekly rotating menus dynamically without modifying base recipe data."*
- **Q: How does `GET /menu` handle today's menu vs advance date ordering without creating duplicate endpoints?**  
  *Answer:* *"Instead of creating separate routes for today vs upcoming dates, `GET /menu` accepts an optional `?date=YYYY-MM-DD` query parameter. If no date is passed, it automatically defaults to `CURRENT_DATE`. This follows standard REST conventions and eliminates endpoint redundancy."*

---

### 📄 `controllers/checkoutController.js`
*Path: `backend/controllers/checkoutController.js`*

#### What It Does:
Calculates authoritative order pricing (`/checkout/quote`) and validates order constraints (`/checkout/validate`).

#### Architectural Rationale:
**Zero-Trust Client Security.** Never trust prices or totals sent from the browser/mobile app. The backend re-queries the database for current unit prices and computes the subtotal, delivery fee, and final amount.

#### Likely Interview Questions:
- **Q: Why does the backend calculate the quote rather than accepting the total sent by the frontend?**  
  *Answer:* *"Client-side data is completely untrusted. An attacker can intercept the HTTP payload and change a ₹150 order to ₹1 using developer tools. Our `/checkout/quote` endpoint independently queries current prices from PostgreSQL, computes the delivery fee from the address pincode, and calculates the true final amount on the server."*
- **Q: What checks does `/checkout/validate` perform before allowing checkout?**  
  *Answer:* *"It verifies three critical business rules:  
  1. Address is within a serviceable delivery cluster.  
  2. The 60–90 minute cutoff time for today's slot has not passed.  
  3. The kitchen has not exceeded its maximum order capacity (e.g. 50 orders/slot)."*

---

### 📄 `controllers/orderController.js`
*Path: `backend/controllers/orderController.js`*

#### What It Does:
Handles the order lifecycle: creating pre-orders, line item insertion, order tracking stepper, customer cancellation, and admin status updates.

#### Architectural Rationale:
Relational Integrity (Master-Detail). Orders are stored in `orders`, while individual items are stored in `order_items` linked by a foreign key with cascade deletion.

#### Likely Interview Questions:
- **Q: How does your order status state machine work?**  
  *Answer:* *"Orders transition through a strict sequence:  
  `pending_payment` ➔ `confirmed` ➔ `preparing` ➔ `ready_for_delivery` ➔ `out_for_delivery` ➔ `delivered`.  
  `cancelled` and `delivery_failed` are terminal states. Customers can only cancel an order while it is still in `pending_payment` or `confirmed` status; once the kitchen begins `preparing`, cancellation is blocked to prevent food waste."*
- **Q: How do you generate unique order numbers?**  
  *Answer:* *"We format them as `HF-YYYYMMDD-XXXX` (e.g., `HF-20261125-4819`). This provides human-readable dates for cooks and delivery drivers while ensuring database uniqueness."*

---

### 📄 `controllers/paymentController.js`
*Path: `backend/controllers/paymentController.js`*

#### What It Does:
Supports Cash on Delivery (COD) and Online Payment Gateway workflows (e.g. Razorpay/UPI), signature verification, asynchronous webhook handling, and admin refund issuance.

#### Architectural Rationale:
Idempotent Webhooks. Payment gateways communicate asynchronously via webhooks. The payment controller records transaction identifiers to avoid double-crediting or duplicate status updates.

#### Likely Interview Questions:
- **Q: How would you verify a Razorpay payment on the backend?**  
  *Answer:* *"Razorpay returns `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. On the backend, we create an HMAC SHA-256 hash of `order_id + '|' + payment_id` using our secret key. If the generated hash matches the signature sent by the gateway, the payment is cryptographically verified as genuine."*

---

### 📄 `controllers/subscriptionController.js`
*Path: `backend/controllers/subscriptionController.js`*

#### What It Does:
Manages recurring monthly meal plans (e.g., 26-day Lunch plan), skip/pause meal dates, and delivery fulfillment logs.

#### Architectural Rationale:
**Balance Preservation via Audit Logging.** When hostel students travel home for the weekend, they use `/subscriptions/:id/skip`. Instead of deducting a meal, we insert a record into `subscription_logs` with action `'skipped'`. The kitchen skips cooking, and the student's `meals_remaining` balance is preserved.

#### Likely Interview Questions:
- **Q: How do you handle customer skip requests without causing meal balance discrepancies?**  
  *Answer:* *"We maintain an audit table `subscription_logs`. When a customer skips, an entry is added with action `'skipped'` for that date. The kitchen query filters out skipped subscriptions, and `meals_remaining` is NOT decremented. Only when a meal is actually delivered (`/record-delivery`) do we decrement `meals_remaining` by 1."*

---

### 📄 `controllers/kitchenController.js`
*Path: `backend/controllers/kitchenController.js`*

#### What It Does:
Provides the live production queue and aggregated dish summary (`/kitchen/production-summary`) for the home cook.

#### Architectural Rationale:
**Zero Food Waste via On-Demand Aggregation.** Instead of guessing how much to cook, the chef calls this endpoint before starting. The system aggregates all line items across active orders for that slot and outputs the exact number of portions required.

#### Likely Interview Questions:
- **Q: How does `getProductionSummary` calculate dish counts?**  
  *Answer:* *"It queries all orders for a specific date and slot with status `confirmed` or `preparing`. It extracts the `order_items` array and reduces it in memory using a hash map: `summaryMap[item_name] += quantity`. This produces a consolidated list: e.g. `{ 'Regular Andhra Meal': 25, 'Curd Rice': 10 }`."*

---

### 📄 `controllers/deliveryController.js`
*Path: `backend/controllers/deliveryController.js`*

#### What It Does:
Manages driver order assignments and delivery state transitions (`assigned` ➔ `picked_up` ➔ `delivered` / `failed`).

#### Architectural Rationale:
PG/Hostel Drop Clustering. Groups multiple orders going to the same landmark (e.g., Sri Sai PG, Vasavi Hostel) so a single delivery staff member can fulfill 10–15 meals in one trip.

#### Likely Interview Questions:
- **Q: How does the delivery module keep order status in sync?**  
  *Answer:* *"When delivery staff updates an assignment status to `'delivered'` in `delivery_assignments`, the controller atomically updates the corresponding parent record in `orders` to `'delivered'`. This triggers real-time tracking updates for the customer."*

---

### 📄 `controllers/adminController.js`
*Path: `backend/controllers/adminController.js`*

#### What It Does:
Powers the business dashboard: daily sales revenue, active order counts, customer order histories, best-selling dishes, operational expense logging, and business settings.

#### Architectural Rationale:
Unit Economics & Cost Control. To ensure profitability during the Vijayawada pilot, the admin module tracks expenses (groceries, packaging, fuel, gas) against daily revenue.

#### Likely Interview Questions:
- **Q: How do you calculate the best-selling products report?**  
  *Answer:* *"We query `order_items`, group rows by `item_name`, and sum both `quantity` and `subtotal`. We then sort the aggregated array descending by total units sold to identify the most popular dishes."*

---

### 📄 `schema.sql`
*Path: `backend/schema.sql`*

#### What It Does:
The complete PostgreSQL database schema containing all 16 tables, primary keys (`BIGSERIAL`), foreign key relationships, cascade rules, `CHECK` constraints, performance indexes, and seed data.

#### Key Architectural Highlights:
1. **Foreign Key Integrity:** `order_items` references `orders(id) ON DELETE CASCADE`.
2. **Data Constraints:** `CHECK (rating >= 1 AND rating <= 5)`, `CHECK (price >= 0)`.
3. **Performance Indexes:**
   - `idx_orders_date_slot ON orders(delivery_date, slot_id)`: Speeds up kitchen tally queries.
   - `idx_menu_avail_date ON menu_availability(date, is_available)`: Speeds up today's menu loading.

---

## 4. System Design & Scaling Questions

### Q1: "What happens if 100 students try to order the last 5 meals at the exact same second?"
> **Answer:**  
> *"In a high-concurrency race condition, multiple requests might read `available_quantity = 5` and attempt to place an order simultaneously.  
> To solve this at scale in PostgreSQL, we can use an atomic database transaction with row-level locking:  
> `SELECT available_quantity FROM menu_availability WHERE id = $1 FOR UPDATE;`  
> Alternatively, we perform an atomic conditional update:  
> `UPDATE menu_availability SET available_quantity = available_quantity - $qty WHERE id = $id AND available_quantity >= $qty;`  
> If the affected row count is 0, the backend rejects the order because stock ran out during checkout."*

### Q2: "How would you scale this backend when expanding from Vijayawada to 5 other cities?"
> **Answer:**  
> *"1. **Multi-Kitchen Tenancy:** Introduce a `kitchen_id` foreign key across `orders`, `service_areas`, and `menu_availability` so each city operates with its own localized kitchen and menu.  
> 2. **Read Caching with Redis:** Cache `/menu` and `/service-areas` in Redis with a 15-minute TTL. Since menu data is read thousands of times but rarely updated, caching reduces database load by 90%.  
> 3. **Message Queues:** Offload OTP delivery, WhatsApp notifications, and order confirmation emails to background workers using BullMQ or RabbitMQ to keep API response times under 50ms."*
