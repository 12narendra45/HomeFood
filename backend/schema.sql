-- ============================================================================
-- DATABASE SCHEMA: Homemade Food Pre-Order & Subscription Platform
-- Location: Vijayawada, Andhra Pradesh
-- Database Engine: PostgreSQL (Supabase)
-- ============================================================================
-- HOW TO RUN:
-- 1. Open your Supabase Project Dashboard (https://supabase.com/dashboard)
-- 2. Go to the "SQL Editor" tab on the left sidebar
-- 3. Paste this entire file and click "Run" (green button)
-- ============================================================================

-- 1. DROP EXISTING TABLES IF RE-CREATING (Clean Setup)
DROP TABLE IF EXISTS feedback CASCADE;
DROP TABLE IF EXISTS business_settings CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS delivery_assignments CASCADE;
DROP TABLE IF EXISTS subscription_logs CASCADE;
DROP TABLE IF EXISTS subscriptions CASCADE;
DROP TABLE IF EXISTS subscription_plans CASCADE;
DROP TABLE IF EXISTS payments CASCADE;
DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS menu_availability CASCADE;
DROP TABLE IF EXISTS menu_items CASCADE;
DROP TABLE IF EXISTS delivery_slots CASCADE;
DROP TABLE IF EXISTS service_areas CASCADE;
DROP TABLE IF EXISTS user_addresses CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ============================================================================
-- 2. USERS & ROLES TABLE
-- Roles: 'customer', 'admin', 'kitchen_staff', 'delivery_staff'
-- ============================================================================
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    phone VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(150),
    email VARCHAR(150),
    role VARCHAR(50) DEFAULT 'customer' CHECK (role IN ('customer', 'admin', 'kitchen_staff', 'delivery_staff')),
    otp_code VARCHAR(10),
    otp_expires_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 3. CUSTOMER ADDRESSES TABLE (Home, PG, Hostel, Office)
-- ============================================================================
CREATE TABLE user_addresses (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label VARCHAR(50) DEFAULT 'PG/Hostel',
    address_line TEXT NOT NULL,
    landmark_or_pg VARCHAR(150),
    pincode VARCHAR(20) NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. SERVICE AREAS TABLE (Pilot Cluster: Vijayawada Zones)
-- ============================================================================
CREATE TABLE service_areas (
    id BIGSERIAL PRIMARY KEY,
    area_name VARCHAR(150) NOT NULL,
    pincode VARCHAR(20) NOT NULL,
    delivery_fee NUMERIC(10, 2) DEFAULT 0.00,
    min_order_amount NUMERIC(10, 2) DEFAULT 50.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 5. DELIVERY SLOTS TABLE (Enforces 60-90 min cutoffs and max capacity)
-- ============================================================================
CREATE TABLE delivery_slots (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slot_type VARCHAR(50) NOT NULL CHECK (slot_type IN ('breakfast', 'lunch', 'dinner')),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    cutoff_time TIME NOT NULL,
    max_capacity INT DEFAULT 50,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. MASTER MENU ITEMS TABLE (Food Catalog)
-- ============================================================================
CREATE TABLE menu_items (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(50) NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner', 'special', 'snack')),
    base_price NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
    is_veg BOOLEAN DEFAULT TRUE,
    portion_size VARCHAR(100) DEFAULT 'Serves 1',
    image_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 7. MENU AVAILABILITY TABLE (Daily Rotating Menu & Dynamic Pricing)
-- Keeps master food items separate from daily scheduling
-- ============================================================================
CREATE TABLE menu_availability (
    id BIGSERIAL PRIMARY KEY,
    menu_item_id BIGINT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    price NUMERIC(10, 2) NOT NULL,
    available_quantity INT DEFAULT 50,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (menu_item_id, date)
);

-- ============================================================================
-- 8. ORDERS TABLE (Status: pending_payment, confirmed, preparing, ready_for_delivery, out_for_delivery, delivered, cancelled, delivery_failed)
-- ============================================================================
CREATE TABLE orders (
    id BIGSERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    address_id BIGINT REFERENCES user_addresses(id) ON DELETE SET NULL,
    delivery_address_text TEXT NOT NULL,
    landmark_or_pg VARCHAR(150),
    delivery_lat DOUBLE PRECISION,
    delivery_lng DOUBLE PRECISION,
    delivery_date DATE NOT NULL,
    slot_id BIGINT REFERENCES delivery_slots(id) ON DELETE SET NULL,
    slot_name VARCHAR(100),
    subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    payment_method VARCHAR(50) DEFAULT 'cod' CHECK (payment_method IN ('cod', 'upi', 'online')),
    payment_status VARCHAR(50) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    order_status VARCHAR(50) DEFAULT 'confirmed' CHECK (order_status IN ('pending_payment', 'confirmed', 'preparing', 'ready_for_delivery', 'out_for_delivery', 'delivered', 'cancelled', 'delivery_failed')),
    cancellation_reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 9. ORDER ITEMS TABLE (Line Items)
-- ============================================================================
CREATE TABLE order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_availability_id BIGINT REFERENCES menu_availability(id) ON DELETE SET NULL,
    menu_item_id BIGINT REFERENCES menu_items(id) ON DELETE SET NULL,
    item_name VARCHAR(255) NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
    subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0)
);

-- ============================================================================
-- 10. PAYMENTS TABLE (COD & Online Payment Gateways)
-- ============================================================================
CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT REFERENCES orders(id) ON DELETE SET NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    amount NUMERIC(10, 2) NOT NULL,
    method VARCHAR(50) DEFAULT 'cod',
    gateway_order_id VARCHAR(150),
    gateway_payment_id VARCHAR(150),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'captured', 'failed', 'refunded')),
    refund_amount NUMERIC(10, 2) DEFAULT 0.00,
    refund_status VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 11. SUBSCRIPTION PLANS TABLE
-- ============================================================================
CREATE TABLE subscription_plans (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    meals_count INT NOT NULL CHECK (meals_count > 0),
    meals_per_day INT DEFAULT 1,
    validity_days INT NOT NULL DEFAULT 30,
    price NUMERIC(10, 2) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 12. SUBSCRIPTIONS TABLE (Customer Meal Plans)
-- ============================================================================
CREATE TABLE subscriptions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_id BIGINT REFERENCES subscription_plans(id) ON DELETE SET NULL,
    plan_name VARCHAR(150) NOT NULL,
    delivery_address_text TEXT NOT NULL,
    landmark_or_pg VARCHAR(150),
    meal_slot VARCHAR(50) DEFAULT 'lunch',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_meals INT NOT NULL,
    meals_remaining INT NOT NULL,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 13. SUBSCRIPTION LOGS (Audit Trail for Deliveries, Skips & Pauses)
-- ============================================================================
CREATE TABLE subscription_logs (
    id BIGSERIAL PRIMARY KEY,
    subscription_id BIGINT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    action VARCHAR(50) NOT NULL CHECK (action IN ('delivered', 'skipped', 'paused', 'resumed')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 14. DELIVERY ASSIGNMENTS TABLE (Driver Staff Tracking)
-- ============================================================================
CREATE TABLE delivery_assignments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    delivery_staff_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    status VARCHAR(50) DEFAULT 'assigned' CHECK (status IN ('assigned', 'picked_up', 'delivered', 'failed')),
    driver_lat DOUBLE PRECISION,
    driver_lng DOUBLE PRECISION,
    location_updated_at TIMESTAMPTZ,
    notes TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 15. EXPENSES TABLE (Cost Control & Profitability Tracking)
-- ============================================================================
CREATE TABLE expenses (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL, -- 'groceries', 'gas', 'packaging', 'labour', 'delivery_fuel', 'marketing'
    amount NUMERIC(10, 2) NOT NULL,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 16. BUSINESS SETTINGS TABLE (Key-Value Config)
-- ============================================================================
CREATE TABLE business_settings (
    id BIGSERIAL PRIMARY KEY,
    setting_key VARCHAR(100) UNIQUE NOT NULL,
    setting_value TEXT NOT NULL,
    description TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 17. FEEDBACK TABLE
-- ============================================================================
CREATE TABLE feedback (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT REFERENCES orders(id) ON DELETE SET NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 18. PERFORMANCE INDEXES
-- ============================================================================
CREATE INDEX idx_orders_date_slot ON orders(delivery_date, slot_id);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(order_status);
CREATE INDEX idx_menu_avail_date ON menu_availability(date, is_available);
CREATE INDEX idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX idx_delivery_staff ON delivery_assignments(delivery_staff_id, status);

-- ============================================================================
-- 19. INITIAL SEED DATA (Vijayawada Pilot)
-- ============================================================================

-- Users (Demo Admin, Cook, Delivery Staff, Customer)
INSERT INTO users (phone, name, email, role, is_active) VALUES
('9999999999', 'Admin Founder', 'admin@homefood.in', 'admin', TRUE),
('8888888888', 'Chef Appa Rao', 'cook@homefood.in', 'kitchen_staff', TRUE),
('7777777777', 'Ramesh Delivery', 'delivery@homefood.in', 'delivery_staff', TRUE),
('9876543210', 'Ravi Student', 'ravi@gmail.com', 'customer', TRUE);

-- Customer Address
INSERT INTO user_addresses (user_id, label, address_line, landmark_or_pg, pincode, is_default) VALUES
(4, 'PG Room', 'Room 204, Sri Sai PG for Men, 3rd Line, Benz Circle', 'Sri Sai PG for Men', '520010', TRUE);

-- Service Areas (Vijayawada Pilot Cluster)
INSERT INTO service_areas (area_name, pincode, delivery_fee, min_order_amount, is_active) VALUES
('Benz Circle', '520010', 0.00, 50.00, TRUE),
('MG Road / Patamata', '520014', 10.00, 50.00, TRUE),
('Siddhartha Nagar', '520010', 0.00, 50.00, TRUE);

-- Delivery Slots
INSERT INTO delivery_slots (name, slot_type, start_time, end_time, cutoff_time, max_capacity, is_active) VALUES
('Breakfast (7:30 AM - 9:00 AM)', 'breakfast', '07:30:00', '09:00:00', '06:30:00', 40, TRUE),
('Lunch (12:00 PM - 1:30 PM)', 'lunch', '12:00:00', '13:30:00', '10:30:00', 50, TRUE),
('Dinner (7:30 PM - 9:00 PM)', 'dinner', '19:30:00', '21:00:00', '18:00:00', 50, TRUE);

-- Master Menu Items
INSERT INTO menu_items (name, description, category, base_price, is_veg, portion_size, image_url, is_active) VALUES
('Regular Andhra Meal', 'Rice, Tomato Pappu, Gongura Chutney, Vegetable Fry, Rasam/Sambar, Papad & Ghee', 'lunch', 70.00, TRUE, 'Serves 1', '/menu/1.png', TRUE),
('Curd Rice Meal', 'Tempered curd rice with mustard, ginger, curry leaves, served with lemon pickle', 'lunch', 50.00, TRUE, 'Serves 1', '/menu/2.png', TRUE),
('Tomato Rice Combo', 'Spiced tomato rice with peanuts, served with onion raita & papad', 'lunch', 60.00, TRUE, 'Serves 1', '/menu/3.png', TRUE),
('Andhra Chicken Curry Special', 'Spicy Andhra style chicken curry (250g) with steamed rice', 'special', 120.00, FALSE, 'Serves 1', '/menu/4.png', TRUE),
('Idli & Vada Breakfast Combo', '3 Soft Idlis + 1 Medu Vada with Peanut Chutney & Sambar', 'breakfast', 45.00, TRUE, 'Serves 1', '/menu/5.png', TRUE),
('Chapati & Curry Meal', '3 Hand-rolled Chapatis with Mix Veg Kurma & Salad', 'dinner', 65.00, TRUE, 'Serves 1', '/menu/6.png', TRUE);

-- Daily Availability (Today's Menu)
INSERT INTO menu_availability (menu_item_id, date, price, available_quantity, is_available) VALUES
(1, CURRENT_DATE, 70.00, 50, TRUE),
(2, CURRENT_DATE, 50.00, 30, TRUE),
(3, CURRENT_DATE, 60.00, 25, TRUE),
(4, CURRENT_DATE, 120.00, 20, TRUE),
(5, CURRENT_DATE, 45.00, 40, TRUE),
(6, CURRENT_DATE, 65.00, 40, TRUE);

-- Subscription Plans
INSERT INTO subscription_plans (name, description, meals_count, meals_per_day, validity_days, price, is_active) VALUES
('Monthly Lunch Plan (26 Days)', 'One fresh Andhra meal every day for 26 days (excluding Sundays)', 26, 1, 30, 1690.00, TRUE),
('Lunch & Dinner Saver (26 Days)', 'Two hot meals daily (Lunch + Dinner) for 26 working days', 52, 2, 30, 3200.00, TRUE),
('Weekly Trial Pack (6 Days)', '6 fresh lunch meals for hostel students testing our food', 6, 1, 7, 390.00, TRUE);

-- Business Settings
INSERT INTO business_settings (setting_key, setting_value, description) VALUES
('kitchen_open_status', 'open', 'Controls whether kitchen is accepting orders today'),
('max_delivery_radius_km', '4', 'Service radius from home kitchen in Vijayawada'),
('contact_phone', '9999999999', 'Customer support WhatsApp & phone number'),
('fssai_reg_number', 'PENDING_REGISTRATION', 'FSSAI License/Registration number displayed on receipts');

-- ============================================================================
-- 20. SUPABASE STORAGE BUCKET FOR DISH IMAGES (Run once if uploading with anon key)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', TRUE)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read menu-images'
    ) THEN
        CREATE POLICY "Public read menu-images"
        ON storage.objects FOR SELECT
        USING (bucket_id = 'menu-images');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Upload menu-images'
    ) THEN
        CREATE POLICY "Upload menu-images"
        ON storage.objects FOR INSERT
        WITH CHECK (bucket_id = 'menu-images');
    END IF;
END $$;
