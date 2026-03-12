import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zziikvopdwogbvmqdfil.supabase.co';
const supabaseKey = 'sb_publishable_na8X2GzPr1gtFL2GLH9Ilw_gsotPbnU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function inspect() {
    const { data: comp } = await supabase.from('empresas').select('*');
    console.log('Empresas:', comp);
    const { data: prof } = await supabase.from('profiles').select('*').limit(1);
    console.log('Profile fields:', prof ? Object.keys(prof[0]) : null);
}
inspect();
