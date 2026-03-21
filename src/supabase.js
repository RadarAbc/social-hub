import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://fjllegupnrloovlkgazy.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_AXWafagw29JO0PRh8fZXhw_2IJ3T5Ye'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
