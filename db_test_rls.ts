import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zziikvopdwogbvmqdfil.supabase.co';
const supabaseKey = 'sb_publishable_na8X2GzPr1gtFL2GLH9Ilw_gsotPbnU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testUpdate() {
    // Try to update a profile and see if it returns error or empty array
    const { data: profiles } = await supabase.from('profiles').select('id').limit(1);
    if (!profiles || profiles.length === 0) return console.log('No profiles');

    // Attempt update
    const id = profiles[0].id;
    const { data, error } = await supabase.from('profiles').update({ full_name: 'Test Edit' }).eq('id', id).select();

    console.log('Update result:', { data, error });
}
testUpdate();
