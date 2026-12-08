/**
 * config/supabase.js
 * ----------------------------------------------------
 * Supabase Client Initialization (Singleton Pattern)
 * Centralized PostgreSQL database client connection.
 */

const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY || process.env.SUPABASE_PUBLLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Warning: Supabase URL or Key is missing in your .env file!');
}

const supabase = createClient(supabaseUrl, supabaseKey);

module.exports = supabase;
