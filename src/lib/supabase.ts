import { createClient } from '@supabase/supabase-js';

const FALLBACK_URL = 'https://jikgamydnbxipqxcsfav.supabase.co';
const FALLBACK_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imppa2dhbXlkbmJ4aXBxeGNzZmF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ2NTUxODksImV4cCI6MjExMDIzMTE4OX0.XYhut9vPbyauZlk8l9bpc9D7qcsTWXT4DyYzyysC5KQ';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || FALLBACK_URL;
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || FALLBACK_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const PDF_BUCKET = 'nuvora-pdfs';
