import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://zziikvopdwogbvmqdfil.supabase.co';
const supabaseKey = 'sb_publishable_na8X2GzPr1gtFL2GLH9Ilw_gsotPbnU';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testFetch() {
    console.log('Fetching atendimentos without auth...');
    const { data, error } = await supabase
        .from('atendimentos')
        .select(`
            *,
            categorias(nome),
            empresas(nome)
        `)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Fetch error:', error);
    } else {
        console.log('Data:', data);

        try {
            const grouped = data.reduce((acc, curr) => {
                const empresaNome = curr.empresas?.nome || 'Sem Empresa';
                if (!acc[empresaNome]) acc[empresaNome] = [];
                acc[empresaNome].push(curr);
                return acc;
            }, {});
            console.log('Grouped successfully:', grouped);
        } catch (e) {
            console.error('Error grouping data:', e);
        }
    }
}

testFetch();
