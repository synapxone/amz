import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Loader2, ArrowRight, Activity, ShieldCheck } from 'lucide-react';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const { error: authError } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (authError) {
            setError(authError.message);
            setLoading(false);
        }
    };

    return (
        <div className="flex-center" style={{ minHeight: '100dvh', background: 'var(--bg-deep)', padding: '1rem' }}>

            {/* Background elements */}
            <div style={{ position: 'fixed', top: '-10%', left: '-10%', width: '50vw', height: '50vw', background: 'radial-gradient(circle, var(--primary-dim) 0%, transparent 60%)', filter: 'blur(80px)', zIndex: 0, opacity: 0.5 }} />
            <div style={{ position: 'fixed', bottom: '-20%', right: '-10%', width: '60vw', height: '60vw', background: 'radial-gradient(circle, var(--secondary-glow) 0%, transparent 60%)', filter: 'blur(100px)', zIndex: 0, opacity: 0.3 }} />

            <div className="premium-card animate-fade" style={{ width: '100%', maxWidth: '420px', zIndex: 10, position: 'relative' }}>
                <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                    <div className="flex-center" style={{
                        width: '64px', height: '64px', margin: '0 auto 1rem', borderRadius: '1.2rem',
                        background: 'linear-gradient(135deg, var(--bg-surface), rgba(255,255,255,0.05))',
                        border: '1px solid var(--glass-border)', boxShadow: '0 8px 30px rgba(0,0,0,0.5)'
                    }}>
                        <Activity size={32} color="var(--primary)" />
                    </div>
                    <h1 className="gradient-text" style={{ fontSize: '1.8rem', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: '0.5rem' }}>
                        Synapx Report
                    </h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        Sistema de Triagem Inteligente
                    </p>
                </div>

                {error && (
                    <div className="animate-fade" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger)', padding: '0.8rem', borderRadius: 'var(--radius)', fontSize: '0.85rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <ShieldCheck size={16} />
                        Credenciais inválidas. Tente novamente.
                    </div>
                )}

                <form onSubmit={handleLogin} style={{ display: 'grid', gap: '1.2rem' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                            Email Institucional
                        </label>
                        <input
                            type="email"
                            required
                            className="input-field"
                            placeholder="analista@empresa.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                            Senha de Acesso
                        </label>
                        <input
                            type="password"
                            required
                            className="input-field"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>

                    <button type="submit" className="premium-btn" disabled={loading} style={{ marginTop: '0.5rem' }}>
                        {loading ? <Loader2 className="animate-spin" size={18} /> : (
                            <>
                                Acessar Painel <ArrowRight size={18} />
                            </>
                        )}
                    </button>
                </form>

                <div style={{ textAlign: 'center', marginTop: '2rem' }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        Problemas com o acesso? Procure o Time Administrativo.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;
