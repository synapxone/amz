import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Webhook, Plus, Trash2, Check, ExternalLink } from 'lucide-react';
import { Navigate } from 'react-router-dom';

const SuperadminPanel = () => {
    const { profile, loading } = useAuth();
    const [webhooks, setWebhooks] = useState<any[]>([]);
    const [newUrl, setNewUrl] = useState('');
    const [newName, setNewName] = useState('');

    const fetchWebhooks = async () => {
        const { data } = await supabase.from('webhooks').select('*').order('created_at', { ascending: false });
        if (data) setWebhooks(data);
    };

    useEffect(() => {
        if (profile?.role === 'superadmin') {
            fetchWebhooks();
        }
    }, [profile]);

    const handleAddWebhook = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newUrl || !newName) return;

        await supabase.from('webhooks').insert([
            { url: newUrl, name: newName, created_by: profile.id }
        ]);

        setNewUrl('');
        setNewName('');
        fetchWebhooks();
    };

    const handleDelete = async (id: string) => {
        await supabase.from('webhooks').delete().eq('id', id);
        fetchWebhooks();
    };

    if (loading) return null;
    if (profile?.role !== 'superadmin') return <Navigate to="/" />;

    return (
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1.5rem', paddingBottom: '3rem' }}>
            <header className="animate-fade" style={{ marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <div className="flex-center" style={{ width: '40px', height: '40px', borderRadius: '0.8rem', background: 'var(--primary-dim)' }}>
                        <Webhook size={20} color="var(--primary)" />
                    </div>
                    Painel Superadmin
                </h1>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                    Gerenciamento global de integrações e configurações do sistema.
                </p>
            </header>

            <section className="animate-fade" style={{ animationDelay: '0.1s' }}>
                <div className="premium-card" style={{ marginBottom: '2rem' }}>
                    <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '1rem' }}>Cadastrar Endpoints (Synapx Webhook)</h2>
                    <form onSubmit={handleAddWebhook} style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: '1rem', alignItems: 'end' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>NOME COMUM</label>
                            <input type="text" className="input-field" placeholder="Ex: Produção Synapx" value={newName} onChange={e => setNewName(e.target.value)} required />
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>URL DO WEBHOOK</label>
                            <input type="url" className="input-field" placeholder="https://..." value={newUrl} onChange={e => setNewUrl(e.target.value)} required />
                        </div>
                        <button type="submit" className="premium-btn" style={{ padding: '0.8rem 1.2rem' }}>
                            <Plus size={18} /> Add
                        </button>
                    </form>
                </div>

                <div style={{ display: 'grid', gap: '1rem' }}>
                    {webhooks.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', padding: '2rem', border: '1px dashed var(--glass-border)', borderRadius: 'var(--radius)' }}>
                            Nenhum webhook cadastrado ainda.
                        </p>
                    ) : (
                        webhooks.map((wh) => (
                            <div key={wh.id} className="premium-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 1.5rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <Check size={18} color="var(--success)" />
                                    <div>
                                        <h3 style={{ fontSize: '0.95rem', fontWeight: 600, margin: 0 }}>{wh.name}</h3>
                                        <a href={wh.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.2rem' }}>
                                            {wh.url.slice(0, 40)}... <ExternalLink size={12} />
                                        </a>
                                    </div>
                                </div>
                                <button onClick={() => handleDelete(wh.id)} className="flex-center" style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.5rem', borderRadius: '0.5rem', transition: '0.2s' }}>
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </section>
        </div>
    );
};

export default SuperadminPanel;
