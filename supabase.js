
const SUPABASE_URL = "https://wwfpldmzfxixaytyksse.supabase.co";

const SUPABASE_KEY = "PASTE_YOUR_PUBLISHABLE_KEY_HERE";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
