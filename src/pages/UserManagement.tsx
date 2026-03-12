import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Users, Plus, Trash2, Shield, ShieldCheck, User, X, ChevronDown, Phone } from 'lucide-react';
import { Navigate } from 'react-router-dom';

interface ProfileRow {
    id: string;
    full_name: string;
    role: string;
    email?: string;
    telefone?: string;
    empresas_vinculadas?: string[];
    created_at?: string;
}

const ROLE_CONFIG: Record<string, { label: string; color: string; bg: string; icon: typeof User }> = {
    user: { label: 'Usuário', color: 'var(--text-muted)', bg: 'rgba(107, 114, 128, 0.12)', icon: User },
    admin: { label: 'Admin', color: 'var(--primary)', bg: 'var(--primary-dim)', icon: Shield },
    superadmin: { label: 'Superadmin', color: 'var(--secondary)', bg: 'rgba(112, 0, 255, 0.12)', icon: ShieldCheck },
};

const UserManagement = () => {
    const { profile: myProfile, loading: authLoading } = useAuth();
    const isSuperadmin = myProfile?.role === 'superadmin';
    const isAdmin = myProfile?.role === 'admin';

    const [users, setUsers] = useState<ProfileRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Form
    const [formEmail, setFormEmail] = useState('');
    const [formPassword, setFormPassword] = useState('');
    const [formName, setFormName] = useState('');
    const [formRole, setFormRole] = useState('user');
    const [formTelefone, setFormTelefone] = useState('');
    const [formEmpresas, setFormEmpresas] = useState<string[]>([]);
    const [editingUserId, setEditingUserId] = useState<string | null>(null);

    const [allEmpresas, setAllEmpresas] = useState<{ id: string; nome: string }[]>([]);

    useEffect(() => {
        supabase.from('empresas').select('id, nome').order('nome').then(({ data }) => {
            if (data) setAllEmpresas(data);
        });
    }, []);

    // ─── Fetch Users ──────────────────────────────────
    const fetchUsers = async () => {
        let query = supabase.from('profiles').select('*').order('created_at', { ascending: false });

        // Admin não pode ver superadmins
        if (isAdmin && !isSuperadmin) {
            query = query.neq('role', 'superadmin');
        }

        const { data, error } = await query;
        if (error) {
            console.error('Erro ao buscar usuários:', error);
        } else {
            setUsers(data || []);
        }
        setLoading(false);
    };

    useEffect(() => {
        if (myProfile && (isAdmin || isSuperadmin)) {
            fetchUsers();
        }
    }, [myProfile]);

    const handleSubmitUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setSaving(true);

        try {
            if (editingUserId) {
                const { error: profileError } = await supabase.from('profiles').update({
                    full_name: formName,
                    role: formRole,
                    telefone: formTelefone,
                    empresas_vinculadas: formEmpresas,
                }).eq('id', editingUserId);

                if (profileError) {
                    const errorMsg = typeof profileError === 'string' ? profileError : profileError.message;
                    if (errorMsg?.includes('empresas_vinculadas') || errorMsg?.includes('column')) {
                        console.warn("Table does not have empresas_vinculadas column yet. Skipping its update.");
                        const { error: fallbackError } = await supabase.from('profiles').update({
                            full_name: formName,
                            role: formRole,
                            telefone: formTelefone,
                        }).eq('id', editingUserId);
                        if (fallbackError) throw fallbackError;
                    } else {
                        throw profileError;
                    }
                }

                const warnings: string[] = [];

                if (formPassword) {
                    const { error: passError } = await supabase.rpc('update_user_password', {
                        target_user_id: editingUserId,
                        new_password: formPassword
                    });
                    if (passError) {
                        console.warn('Senha não alterada:', passError.message);
                        warnings.push('Senha não alterada (função SQL não configurada)');
                    }
                }

                if (formEmail) {
                    const { error: emailError } = await supabase.rpc('update_user_email', {
                        target_user_id: editingUserId,
                        new_email: formEmail
                    });
                    if (emailError) {
                        console.warn('Email não alterado:', emailError.message);
                        warnings.push('Email não alterado (função SQL não configurada)');
                    }
                }

                if (warnings.length > 0) {
                    setSuccess('Perfil atualizado. Avisos: ' + warnings.join('; '));
                } else {
                    setSuccess('Usuário atualizado com sucesso!');
                }
            } else {
                // Criar no auth
                const { data: authData, error: authError } = await supabase.auth.signUp({
                    email: formEmail,
                    password: formPassword,
                });

                if (authError) throw authError;
                if (!authData.user) throw new Error('Falha ao criar usuário');

                // Criar profile
                const { error: profileError } = await supabase.from('profiles').upsert({
                    id: authData.user.id,
                    full_name: formName,
                    role: formRole,
                    telefone: formTelefone,
                    empresas_vinculadas: formEmpresas,
                });

                if (profileError) {
                    const errorMsg = profileError.message || '';
                    if (errorMsg.includes('empresas_vinculadas') || errorMsg.includes('column')) {
                        console.warn("Table does not have empresas_vinculadas column yet.");
                        const { error: fallbackError } = await supabase.from('profiles').upsert({
                            id: authData.user.id,
                            full_name: formName,
                            role: formRole,
                            telefone: formTelefone,
                        });
                        if (fallbackError) throw fallbackError;
                    } else {
                        throw profileError;
                    }
                }
                setSuccess(`Usuário ${formEmail} criado com sucesso!`);
            }

            setFormEmail('');
            setFormPassword('');
            setFormName('');
            setFormRole('user');
            setFormTelefone('');
            setFormEmpresas([]);
            setEditingUserId(null);
            setShowForm(false);
            fetchUsers();
        } catch (err: any) {
            setError(err.message || 'Erro ao processar usuário');
        } finally {
            setSaving(false);
        }
    };

    const handleEditClick = (user: ProfileRow) => {
        setEditingUserId(user.id);
        setFormName(user.full_name || '');
        setFormEmail('');
        setFormPassword('');
        setFormRole(user.role || 'user');
        setFormTelefone(user.telefone || '');
        setFormEmpresas(user.empresas_vinculadas || []);
        setShowForm(true);
        setError('');
        setSuccess('');
    };


    // ─── Update Role ──────────────────────────────────
    const handleRoleChange = async (userId: string, newRole: string) => {
        const targetUser = users.find(u => u.id === userId);

        // Admin não pode promover para superadmin
        if (isAdmin && !isSuperadmin && newRole === 'superadmin') return;
        // Admin não pode editar superadmin
        if (isAdmin && !isSuperadmin && targetUser?.role === 'superadmin') return;
        // Não pode editar a si mesmo
        if (userId === myProfile?.id) return;

        const { error } = await supabase
            .from('profiles')
            .update({ role: newRole })
            .eq('id', userId);

        if (error) {
            console.error('Erro ao atualizar role:', error);
        } else {
            fetchUsers();
        }
    };

    // ─── Delete User ──────────────────────────────────
    const handleDelete = async (userId: string) => {
        const targetUser = users.find(u => u.id === userId);

        // Admin não pode deletar superadmin
        if (isAdmin && !isSuperadmin && targetUser?.role === 'superadmin') return;
        // Não pode deletar a si mesmo
        if (userId === myProfile?.id) return;

        // 1) Deletar profile
        const { error: profileErr } = await supabase.from('profiles').delete().eq('id', userId);

        if (profileErr) {
            setError('Erro ao deletar perfil: ' + profileErr.message);
            return;
        }

        // 2) Tentar deletar do auth via RPC (requer função SQL)
        const { error: authErr } = await supabase.rpc('delete_user_by_id', { target_user_id: userId });
        if (authErr) {
            console.warn('Profile deletado, mas não foi possível remover do auth:', authErr.message);
        }

        setDeleteConfirm(null);
        setSuccess('Usuário removido com sucesso.');
        fetchUsers();
    };

    // ─── Guards ───────────────────────────────────────
    if (authLoading) return null;
    if (!isAdmin && !isSuperadmin) return <Navigate to="/" />;

    const availableRoles = isSuperadmin
        ? ['user', 'admin', 'superadmin']
        : ['user', 'admin'];

    // ─── Render ───────────────────────────────────────
    return (
        <div style={{ maxWidth: '900px', margin: '0 auto', padding: '1.5rem', paddingBottom: '3rem' }}>
            {/* Header */}
            <header className="animate-fade" style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                        <div className="flex-center" style={{ width: '40px', height: '40px', borderRadius: '0.8rem', background: 'var(--primary-dim)' }}>
                            <Users size={20} color="var(--primary)" />
                        </div>
                        Gerenciar Usuários
                    </h1>
                    <button
                        className="premium-btn"
                        onClick={() => {
                            if (showForm) {
                                setShowForm(false);
                                setEditingUserId(null);
                                setFormEmail('');
                                setFormPassword('');
                                setFormName('');
                                setFormRole('user');
                                setFormTelefone('');
                                setFormEmpresas([]);
                            } else {
                                setShowForm(true);
                            }
                            setError('');
                            setSuccess('');
                        }}
                        style={{ padding: '0.6rem 1.2rem', fontSize: '0.85rem' }}
                    >
                        {showForm ? <X size={16} /> : <Plus size={16} />}
                        {showForm ? 'Cancelar' : 'Novo Usuário'}
                    </button>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
                    {isSuperadmin ? 'Gerencie todos os usuários do sistema.' : 'Gerencie usuários e administradores.'}
                </p>
            </header>

            {/* Feedback */}
            {error && (
                <div className="animate-fade" style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 'var(--radius)', padding: '0.8rem 1rem', marginBottom: '1rem', color: 'var(--danger)', fontSize: '0.85rem' }}>
                    {error}
                </div>
            )}
            {success && (
                <div className="animate-fade" style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius)', padding: '0.8rem 1rem', marginBottom: '1rem', color: 'var(--success)', fontSize: '0.85rem' }}>
                    {success}
                </div>
            )}

            {/* Create / Edit User Form */}
            {showForm && (
                <div className="premium-card animate-fade" style={{ marginBottom: '2rem' }}>
                    <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>
                        {editingUserId ? 'Editar Usuário' : 'Cadastrar Novo Usuário'}
                    </h2>
                    <form onSubmit={handleSubmitUser}>
                        <div className="user-form-grid">
                            <div>
                                <label className="form-label">NOME COMPLETO</label>
                                <input type="text" className="input-field" placeholder="João Silva" value={formName} onChange={e => setFormName(e.target.value)} required />
                            </div>
                            <div>
                                <label className="form-label">
                                    {editingUserId ? 'NOVO E-MAIL (deixe em branco para manter)' : 'E-MAIL'}
                                </label>
                                <input
                                    type="email"
                                    className="input-field"
                                    placeholder={editingUserId ? 'Deixe vazio para não alterar' : 'joao@empresa.com'}
                                    value={formEmail}
                                    onChange={e => setFormEmail(e.target.value)}
                                    required={!editingUserId}
                                    autoComplete="off"
                                />
                            </div>
                            <div>
                                <label className="form-label">
                                    {editingUserId ? 'NOVA SENHA (deixe em branco para manter)' : 'SENHA'}
                                </label>
                                <input
                                    type="password"
                                    className="input-field"
                                    placeholder={editingUserId ? 'Deixe vazio para não alterar' : 'Mínimo 6 caracteres'}
                                    value={formPassword}
                                    onChange={e => setFormPassword(e.target.value)}
                                    required={!editingUserId}
                                    minLength={!editingUserId || formPassword ? 6 : undefined}
                                    autoComplete="new-password"
                                />
                            </div>
                            <div>
                                <label className="form-label">TELEFONE (com DDI+DDD)</label>
                                <div style={{ position: 'relative' }}>
                                    <Phone size={14} style={{ position: 'absolute', top: '50%', left: '0.8rem', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                                    <input
                                        type="tel"
                                        className="input-field"
                                        style={{ paddingLeft: '2.2rem' }}
                                        placeholder="Ex: 551199999999"
                                        value={formTelefone}
                                        onChange={e => setFormTelefone(e.target.value.replace(/\D/g, ''))}
                                        required
                                        pattern="\d{10,15}"
                                        title="Somente números, entre 10 e 15 dígitos (ex: 551199999999)"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="form-label">PERFIL</label>
                                <select className="input-field" value={formRole} onChange={e => setFormRole(e.target.value)}>
                                    {availableRoles.map(r => (
                                        <option key={r} value={r}>{ROLE_CONFIG[r]?.label || r}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Assign Companies to non-superadmin users */}
                        {formRole !== 'superadmin' && allEmpresas.length > 0 && (
                            <div style={{ marginTop: '1.5rem', background: 'var(--glass)', padding: '1rem', borderRadius: 'var(--radius)', border: '1px solid var(--glass-border)' }}>
                                <label className="form-label" style={{ marginBottom: '1rem' }}>PREFEITURAS VINCULADAS AO USUÁRIO</label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.8rem' }}>
                                    {allEmpresas.map(emp => {
                                        const isChecked = formEmpresas.includes(emp.id);
                                        return (
                                            <label key={emp.id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontSize: '0.85rem' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={isChecked}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setFormEmpresas(prev => [...prev, emp.id]);
                                                        } else {
                                                            setFormEmpresas(prev => prev.filter(id => id !== emp.id));
                                                        }
                                                    }}
                                                    style={{ cursor: 'pointer', accentColor: 'var(--primary)', width: 16, height: 16 }}
                                                />
                                                {emp.nome}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <button type="submit" className="premium-btn" disabled={saving} style={{ marginTop: '1rem', padding: '0.7rem 2rem' }}>
                            {saving ? 'Processando...' : editingUserId ? 'Salvar Alterações' : 'Criar Usuário'}
                        </button>
                    </form>
                </div>
            )}

            {/* User List */}
            {loading ? (
                <div style={{ display: 'grid', gap: '0.8rem' }}>
                    {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 'var(--radius)' }} />)}
                </div>
            ) : users.length === 0 ? (
                <div className="empty-state">
                    <Users size={48} color="var(--text-muted)" strokeWidth={1.5} />
                    <p>Nenhum usuário encontrado.</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '0.6rem' }}>
                    {users.map(u => {
                        const config = ROLE_CONFIG[u.role] || ROLE_CONFIG.user;
                        const RoleIcon = config.icon;
                        const isMe = u.id === myProfile?.id;
                        const canEdit = !isMe && (isSuperadmin || u.role !== 'superadmin');

                        return (
                            <div
                                key={u.id}
                                className="premium-card user-row animate-fade"
                                style={{ padding: '1rem 1.2rem' }}
                            >
                                <div className="user-row-info">
                                    <img
                                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(u.full_name || 'U')}&background=0b0f1a&color=00e5ff&bold=true&size=64`}
                                        alt=""
                                        style={{ width: 38, height: 38, borderRadius: '50%', border: '2px solid var(--glass-border)' }}
                                    />
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                                            {u.full_name || 'Sem nome'}
                                            {isMe && <span style={{ fontSize: '0.7rem', color: 'var(--primary)', marginLeft: '0.5rem' }}>(você)</span>}
                                        </div>
                                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                            {u.email || 'email não disponível'}
                                            {u.telefone && <span style={{ marginLeft: '0.6rem' }}><Phone size={11} style={{ verticalAlign: '-1px', marginRight: '0.2rem' }} />{u.telefone}</span>}
                                        </div>
                                    </div>
                                </div>

                                <div className="user-row-actions">
                                    {/* Role Badge / Selector */}
                                    {canEdit ? (
                                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <div style={{ position: 'relative' }}>
                                                <select
                                                    className="role-select"
                                                    style={{ color: config.color, background: config.bg }}
                                                    value={u.role}
                                                    onChange={e => handleRoleChange(u.id, e.target.value)}
                                                >
                                                    {availableRoles.map(r => (
                                                        <option key={r} value={r}>{ROLE_CONFIG[r]?.label || r}</option>
                                                    ))}
                                                </select>
                                                <ChevronDown size={12} style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: config.color }} />
                                            </div>
                                            <button
                                                className="premium-btn"
                                                onClick={() => handleEditClick(u)}
                                                style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', background: 'var(--bg-deep)' }}
                                            >
                                                Editar
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <span className="role-badge" style={{ color: config.color, background: config.bg }}>
                                                <RoleIcon size={12} /> {config.label}
                                            </span>
                                            {isMe && (
                                                <button
                                                    className="premium-btn"
                                                    onClick={() => handleEditClick(u)}
                                                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem', background: 'var(--bg-deep)' }}
                                                >
                                                    Editar Perfil
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {/* Delete */}
                                    {canEdit && (
                                        deleteConfirm === u.id ? (
                                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                                                <button
                                                    onClick={() => handleDelete(u.id)}
                                                    style={{ background: 'var(--danger)', border: 'none', color: 'white', padding: '0.35rem 0.7rem', borderRadius: '0.4rem', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                                                >
                                                    Confirmar
                                                </button>
                                                <button
                                                    onClick={() => setDeleteConfirm(null)}
                                                    style={{ background: 'var(--bg-surface)', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)', padding: '0.35rem 0.7rem', borderRadius: '0.4rem', fontSize: '0.75rem', cursor: 'pointer' }}
                                                >
                                                    Não
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => setDeleteConfirm(u.id)}
                                                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.4rem', borderRadius: '0.4rem', transition: '0.2s' }}
                                                title="Remover usuário"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Stats */}
            <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                {Object.entries(
                    users.reduce((acc, u) => { acc[u.role] = (acc[u.role] || 0) + 1; return acc; }, {} as Record<string, number>)
                ).map(([role, count]) => {
                    const config = ROLE_CONFIG[role] || ROLE_CONFIG.user;
                    return (
                        <span key={role} style={{ fontSize: '0.75rem', color: config.color, background: config.bg, padding: '0.3rem 0.8rem', borderRadius: '1rem', fontWeight: 600 }}>
                            {count} {config.label}{Number(count) !== 1 ? 's' : ''}
                        </span>
                    );
                })}
            </div>
        </div>
    );
};

export default UserManagement;
