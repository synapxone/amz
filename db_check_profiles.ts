import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zziikvopdwogbvmqdfil.supabase.co';
const supabaseKey = 'sb_publishable_na8X2GzPr1gtFL2GLH9Ilw_gsotPbnU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function inspectProfileColumns() {
    const { data, error } = await supabase.from('profiles').select('*').limit(1);
    console.log("Profiles output:", data, error);
}

inspectProfileColumns();
