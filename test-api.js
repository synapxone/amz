import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zziikvopdwogbvmqdfil.supabase.co';
const supabaseKey = 'sb_publishable_na8X2GzPr1gtFL2GLH9Ilw_gsotPbnU';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testQuery() {
    console.log('Logging in as Bruno...');
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: 'bruno.ferraz68@gmail.com',
        password: '123456'
    });

    if (authError) {
        console.error('Login failed:', authError.message);
        return;
    }

    console.log('User logged in. ID:', authData.session.user.id);
    console.log('Fetching atendimentos...');

    const { data, error } = await supabase.from('atendimentos').select('*');

    if (error) {
        console.error('Fetch error:', error);
    } else {
        console.log('Tickets found:', data.length);
        console.log(data);
    }
}

testQuery();
