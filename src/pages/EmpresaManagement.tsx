import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Building2, Plus, Trash2, X } from 'lucide-react';
import { Navigate } from 'react-router-dom';

interface EmpresaRow {
    id: string;
    nome: string;
    created_at?: string;
}

const EmpresaManagement = () => {
    const { profile, loading: authLoading } = useAuth();
    const isAdmin = profile?.role === 'admin' || profile?.role === 'superadmin';

    const [empresas, setEmpresas] = useState<EmpresaRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formNome, setFormNome] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const fetchEmpresas = async () => {
        const { data, error } = await supabase.from('empresas').select('*').order('nome', { ascending: true });
        if (error) {
            console.error('Erro ao buscar empresas:', error);
        } else {
            setEmpresas(data || []);
        }
        setLoading(false);
    };

    useEffect(() => {
        if (isAdmin) fetchEmpresas();
    }, [isAdmin]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setSaving(true);

        try {
            const { error: insertError } = await supabase.from('empresas').insert([{ nome: formNome }]);
            if (insertError) throw insertError;

            setSuccess(`Empresa "${formNome}" cadastrada com sucesso!`);
            setFormNome('');
            setShowForm(false);
            fetchEmpresas();
        } catch (err: any) {
            setError(err.message || 'Erro ao cadastrar empresa');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Deseja realmente remover esta empresa? Todos os vínculos podem ser afetados.')) return;

        const { error } = await supabase.from('empresas').delete().eq('id', id);
        if (error) {
            alert('Erro ao deletar: ' + error.message);
        } else {
            fetchEmpresas();
        }
    };

    if (authLoading) return null;
    if (!isAdmin) return <Navigate to="/" />;

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.5rem', paddingBottom: '3rem' }}>
            <header className="animate-fade" style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                        <div className="flex-center" style={{ width: '40px', height: '40px', borderRadius: '0.8rem', background: 'var(--primary-dim)' }}>
                            <Building2 size={20} color="var(--primary)" />
                        </div>
                        Empresas (Prefeituras)
                    </h1>
                    <button
                        className="premium-btn"
                        onClick={() => { setShowForm(!showForm); setError(''); setSuccess(''); }}
                        style={{ padding: '0.6rem 1.2rem', fontSize: '0.85rem' }}
                    >
                        {showForm ? <X size={16} /> : <Plus size={16} />}
                        {showForm ? 'Cancelar' : 'Nova Empresa'}
                    </button>
                </div>
            </header>

            {error && <div className="animate-fade" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius)', padding: '0.8rem 1rem', marginBottom: '1rem', color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</div>}
            {success && <div className="animate-fade" style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius)', padding: '0.8rem 1rem', marginBottom: '1rem', color: 'var(--success)', fontSize: '0.85rem' }}>{success}</div>}

            {showForm && (
                <div className="premium-card animate-fade" style={{ marginBottom: '2rem' }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Cadastrar Empresa</h2>
                    <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
                        <div style={{ flex: 1 }}>
                            <label className="form-label">Nome da Instituição/Câmara</label>
                            <input type="text" className="input-field" placeholder="Ex: Prefeitura de São Paulo" value={formNome} onChange={e => setFormNome(e.target.value)} required />
                        </div>
                        <button type="submit" className="premium-btn" disabled={saving || !formNome.trim()} style={{ padding: '0.7rem 2rem' }}>
                            {saving ? 'Salvando...' : 'Salvar'}
                        </button>
                    </form>
                </div>
            )}

            {loading ? (
                <div style={{ display: 'grid', gap: '0.8rem' }}>{[1, 2].map(i => <div key={i} className="skeleton" style={{ height: 60, borderRadius: 'var(--radius)' }} />)}</div>
            ) : empresas.length === 0 ? (
                <div className="empty-state">
                    <Building2 size={48} color="var(--text-muted)" strokeWidth={1.5} />
                    <p>Nenhuma empresa cadastrada.</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '0.6rem' }}>
                    {empresas.map(emp => (
                        <div key={emp.id} className="premium-card animate-fade" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.2rem' }}>
                            <div style={{ fontWeight: 600 }}>{emp.nome}</div>
                            <button
                                onClick={() => handleDelete(emp.id)}
                                style={{ background: 'rgba(239, 68, 68, 0.1)', border: 'none', color: 'var(--danger)', padding: '0.4rem', borderRadius: '0.4rem', cursor: 'pointer', transition: '0.2s' }}
                                title="Remover"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default EmpresaManagement;
