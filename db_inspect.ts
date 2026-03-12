import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zziikvopdwogbvmqdfil.supabase.co';
const supabaseKey = 'sb_publishable_na8X2GzPr1gtFL2GLH9Ilw_gsotPbnU';
const supabase = createClient(supabaseUrl, supabaseKey);

async function inspect() {
    console.log('Inspecting companies...');
    const { data: companies, error: compErr } = await supabase.from('empresas').select('*').limit(5);
    console.log(companies, compErr);

    console.log('Inspecting profile_empresas or similar...');
    const { data: rel, error: relErr } = await supabase.from('perfil_empresas').select('*').limit(5);
    console.log(rel, relErr);

    const { data: rel2, error: relErr2 } = await supabase.from('usuarios_empresas').select('*').limit(5);
    console.log(rel2, relErr2);
}
inspect();
