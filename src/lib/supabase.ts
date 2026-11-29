import { createClient } from '@supabase/supabase-js'

// The publishable (anon) key is designed to be public. Row Level Security on every table limits what it can do:
// read everything, write only the live Mumbai 2027 edition; historical 2025 rows are blocked by a database trigger.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://oarolqzilqnbsymxbpig.supabase.co'
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9hcm9scXppbHFuYnN5bXhicGlnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5MzE3MTEsImV4cCI6MjExMTUwNzcxMX0.1Jq18O-evU8nuD7u3R6SUqfz-7xxbafWxJDONXE2N7M'

export const supabase = createClient(url, key, { auth: { persistSession: false } })
export const FUNCTIONS_URL = `${url}/functions/v1`
export const PUBLIC_KEY = key
