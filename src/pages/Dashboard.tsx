import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
    Clock, MessageSquare, ChevronRight, Users, Layers,
    CheckSquare, Square, CheckCircle, LayoutGrid, LogOut,
    Building2, X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type FilterType = 'todos' | 'aberto' | 'resolvido';

const Dashboard = () => {
    const { profile, signOut } = useAuth();
    const navigate = useNavigate();
    const [allTickets, setAllTickets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedTickets, setSelectedTickets] = useState<string[]>([]);
    const [consolidating, setConsolidating] = useState(false);
    const [filter, setFilter] = useState<FilterType>('todos');
    const [sidebarEmpresa, setSidebarEmpresa] = useState<string | null>(null);

    // ─── Data Fetching ───────────────────────────────────
    const fetchAtendimentos = async () => {
        try {
            let query = supabase
                .from('atendimentos')
                .select(`*, categorias(nome), empresas(nome)`)
                .order('created_at', { ascending: false });

            // Usuários comuns só veem as prefeituras que estão vinculadas ao seu perfil
            if (profile?.role === 'user') {
                const vinculadas = profile.empresas_vinculadas || [];
                if (vinculadas.length > 0) {
                    query = query.in('id_empresa', vinculadas);
                } else {
                    // Se não tiver nenhuma vinculada, traz vazio
                    query = query.eq('id_empresa', '00000000-0000-0000-0000-000000000000');
                }
            }

            const { data, error } = await query;

            if (error) {
                console.error('Erro ao buscar atendimentos:', error);
            } else if (data) {
                setAllTickets(data);
            }
        } catch (e: any) {
            console.error('Exceção ao buscar atendimentos:', e.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAtendimentos();

        const channel = supabase
            .channel('atendimentos_changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'atendimentos' }, () => {
                fetchAtendimentos();
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, [profile]);

    // ─── Derived Data ────────────────────────────────────
    const stats = useMemo(() => {
        const empresas = new Set(allTickets.map(t => t.empresas?.nome).filter(Boolean));
        return {
            total: allTickets.length,
            abertos: allTickets.filter(t => t.status !== 'resolvido').length,
            resolvidos: allTickets.filter(t => t.status === 'resolvido').length,
            empresas: empresas.size,
        };
    }, [allTickets]);

    const empresasList = useMemo(() => {
        const map: Record<string, number> = {};
        allTickets.forEach(t => {
            const nome = t.empresas?.nome || 'Sem Empresa';
            map[nome] = (map[nome] || 0) + 1;
        });
        return Object.entries(map).sort((a, b) => b[1] - a[1]);
    }, [allTickets]);

    const filteredGroups = useMemo(() => {
        let tickets = allTickets;

        if (filter === 'aberto') tickets = tickets.filter(t => t.status !== 'resolvido');
        if (filter === 'resolvido') tickets = tickets.filter(t => t.status === 'resolvido');
        if (sidebarEmpresa) tickets = tickets.filter(t => (t.empresas?.nome || 'Sem Empresa') === sidebarEmpresa);

        const grouped: Record<string, any[]> = {};
        tickets.forEach(t => {
            const nome = t.empresas?.nome || 'Sem Empresa';
            if (!grouped[nome]) grouped[nome] = [];
            grouped[nome].push(t);
        });

        return Object.entries(grouped).map(([name, tickets]) => ({ name, tickets }));
    }, [allTickets, filter, sidebarEmpresa]);

    // ─── Actions ─────────────────────────────────────────
    const toggleTicket = (id: string) => {
        setSelectedTickets(prev =>
            prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
        );
    };

    const handleConsolidate = async (empresaName: string) => {
        if (selectedTickets.length < 2) return;
        setConsolidating(true);

        try {
            const { data: tickets } = await supabase
                .from('atendimentos')
                .select('sintese_fato, transcricao_bruta, id_empresa')
                .in('id', selectedTickets);

            if (!tickets || tickets.length === 0) return;

            const consolidadoTexto = `RELATÓRIO CONSOLIDADO - ${empresaName}\n\nResumo: Foram analisadas ${tickets.length} demandas.\n\nConteúdo Mesclado: ` +
                tickets.map(t => t.sintese_fato || t.transcricao_bruta).join(' | ');

            const { data: report } = await supabase
                .from('relatorios_consolidados')
                .insert([{
                    periodo_referencia: new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
                    sintese_ia: consolidadoTexto,
                    total_atendimentos: tickets.length,
                    id_empresa: tickets[0].id_empresa,
                    status: 'rascunho'
                }])
                .select()
                .single();

            if (report) {
                await supabase
                    .from('atendimentos')
                    .update({ id_consolidado: report.id, status: 'resolvido' })
                    .in('id', selectedTickets);

                setSelectedTickets([]);
                fetchAtendimentos();
            }
        } catch (err) {
            console.error(err);
        } finally {
            setConsolidating(false);
        }
    };

    // ─── Loading State ───────────────────────────────────
    if (loading) {
        return (
            <div className="dash-layout">
                <aside className="dash-sidebar">
                    <div className="skeleton" style={{ width: '100%', height: 42 }} />
                    <div className="skeleton" style={{ width: '80%', height: 16 }} />
                    <div className="skeleton" style={{ width: '60%', height: 16 }} />
                </aside>
                <main className="dash-main">
                    <div className="kpi-grid">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="skeleton" style={{ height: 100, borderRadius: 'var(--radius)' }} />
                        ))}
                    </div>
                    <div className="ticket-grid">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="skeleton" style={{ height: 160, borderRadius: 'var(--radius)' }} />
                        ))}
                    </div>
                </main>
            </div>
        );
    }

    // ─── Render ──────────────────────────────────────────
    return (
        <div className="dash-layout">
            {/* ═══ Sidebar ═══ */}
            <aside className="dash-sidebar">
                <div className="user-card">
                    <img
                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(profile?.full_name || 'U')}&background=0b0f1a&color=00e5ff&bold=true&size=84`}
                        alt="Avatar"
                        className="user-avatar"
                    />
                    <div>
                        <div className="user-name">{profile?.full_name || 'Analista'}</div>
                        <div className="user-role">{profile?.role || 'user'}</div>
                    </div>
                </div>

                <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '1rem' }}>
                    <p style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: 600 }}>
                        Empresas
                    </p>
                    <nav className="side-nav">
                        <button
                            className={`side-nav-item ${!sidebarEmpresa ? 'active' : ''}`}
                            onClick={() => setSidebarEmpresa(null)}
                        >
                            <LayoutGrid size={16} /> Todas
                            <span className="side-nav-count">{allTickets.length}</span>
                        </button>
                        {empresasList.map(([name, count]) => (
                            <button
                                key={name}
                                className={`side-nav-item ${sidebarEmpresa === name ? 'active' : ''}`}
                                onClick={() => setSidebarEmpresa(sidebarEmpresa === name ? null : name)}
                            >
                                <Building2 size={16} /> {name}
                                <span className="side-nav-count">{count}</span>
                            </button>
                        ))}
                    </nav>
                </div>

                <div style={{ marginTop: 'auto' }}>
                    <button
                        className="side-nav-item"
                        onClick={signOut}
                        style={{ color: 'var(--danger)' }}
                    >
                        <LogOut size={16} /> Sair
                    </button>
                </div>
            </aside>

            {/* ═══ Main Content ═══ */}
            <main className="dash-main">
                {/* Header */}
                <header className="animate-fade" style={{ marginBottom: '2rem' }}>
                    <h1 style={{ fontSize: '1.6rem', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.3rem' }}>
                        Central de Demandas
                    </h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        Olá, {profile?.full_name?.split(' ')[0] || 'Analista'}. {sidebarEmpresa ? `Filtrando: ${sidebarEmpresa}` : 'Visão geral de todos os atendimentos.'}
                    </p>
                </header>

                {/* KPI Cards */}
                <div className="kpi-grid stagger">
                    <div className="kpi-card animate-fade">
                        <div className="kpi-icon" style={{ background: 'var(--primary-dim)' }}>
                            <Layers size={18} color="var(--primary)" />
                        </div>
                        <div className="kpi-value">{stats.total}</div>
                        <div className="kpi-label">Total</div>
                    </div>
                    <div className="kpi-card animate-fade">
                        <div className="kpi-icon" style={{ background: 'rgba(251, 191, 36, 0.1)' }}>
                            <Clock size={18} color="#fbbf24" />
                        </div>
                        <div className="kpi-value" style={{ color: '#fbbf24' }}>{stats.abertos}</div>
                        <div className="kpi-label">Em Aberto</div>
                    </div>
                    <div className="kpi-card animate-fade">
                        <div className="kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.1)' }}>
                            <CheckCircle size={18} color="var(--success)" />
                        </div>
                        <div className="kpi-value" style={{ color: 'var(--success)' }}>{stats.resolvidos}</div>
                        <div className="kpi-label">Resolvidos</div>
                    </div>
                    <div className="kpi-card animate-fade">
                        <div className="kpi-icon" style={{ background: 'rgba(112, 0, 255, 0.1)' }}>
                            <Users size={18} color="var(--secondary)" />
                        </div>
                        <div className="kpi-value" style={{ color: 'var(--secondary)' }}>{stats.empresas}</div>
                        <div className="kpi-label">Empresas</div>
                    </div>
                </div>

                {/* Filter Tabs */}
                <div className="filter-tabs">
                    <button className={`filter-tab ${filter === 'todos' ? 'active' : ''}`} onClick={() => setFilter('todos')}>
                        Todos <span className="count">{allTickets.length}</span>
                    </button>
                    <button className={`filter-tab ${filter === 'aberto' ? 'active' : ''}`} onClick={() => setFilter('aberto')}>
                        Abertos <span className="count">{stats.abertos}</span>
                    </button>
                    <button className={`filter-tab ${filter === 'resolvido' ? 'active' : ''}`} onClick={() => setFilter('resolvido')}>
                        Resolvidos <span className="count">{stats.resolvidos}</span>
                    </button>
                </div>

                {/* Ticket Groups */}
                {filteredGroups.length === 0 ? (
                    <div className="empty-state animate-fade">
                        <MessageSquare size={48} color="var(--text-muted)" strokeWidth={1.5} />
                        <p>Nenhuma demanda encontrada{filter !== 'todos' ? ' com este filtro' : ''}.</p>
                    </div>
                ) : (
                    <div style={{ display: 'grid', gap: '2.5rem', paddingBottom: selectedTickets.length >= 2 ? '5rem' : '2rem' }}>
                        {filteredGroups.map((empresa) => (
                            <section key={empresa.name} className="animate-fade">
                                <div className="empresa-header">
                                    <h2 className="empresa-title">
                                        <Building2 size={20} color="var(--primary)" />
                                        {empresa.name}
                                        <span className="empresa-badge">{empresa.tickets.length} ticket{empresa.tickets.length !== 1 ? 's' : ''}</span>
                                    </h2>
                                </div>

                                <div className="ticket-grid stagger">
                                    {empresa.tickets.map((ticket: any) => {
                                        const isSelected = selectedTickets.includes(ticket.id);
                                        const isResolvido = ticket.status === 'resolvido';

                                        return (
                                            <div
                                                key={ticket.id}
                                                className={`ticket-card animate-fade ${isSelected ? 'selected' : ''}`}
                                                onClick={() => toggleTicket(ticket.id)}
                                            >
                                                <div className="ticket-check">
                                                    {isSelected
                                                        ? <CheckSquare size={18} color="var(--primary)" />
                                                        : <Square size={18} color="rgba(255,255,255,0.1)" />
                                                    }
                                                </div>

                                                <span className="ticket-category">
                                                    {ticket.categorias?.nome || 'Geral'}
                                                </span>

                                                <h3 className="ticket-title">
                                                    {ticket.sintese_fato?.slice(0, 80) || 'Novo Ticket WhatsApp'}
                                                </h3>

                                                <p className="ticket-preview">
                                                    {ticket.transcricao_bruta}
                                                </p>

                                                <div className="ticket-footer">
                                                    <span className="ticket-time">
                                                        <Clock size={12} />
                                                        {new Date(ticket.created_at).toLocaleDateString('pt-BR')}
                                                    </span>

                                                    <span className={`ticket-status ${isResolvido ? 'resolvido' : 'aberto'}`}>
                                                        {isResolvido ? 'Resolvido' : 'Aberto'}
                                                    </span>

                                                    <button
                                                        className="ticket-detail-btn"
                                                        onClick={(e) => { e.stopPropagation(); navigate(`/ocorrencia/${ticket.id}`); }}
                                                    >
                                                        Detalhes <ChevronRight size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </main>

            {/* ═══ Consolidation Bar ═══ */}
            {selectedTickets.length >= 2 && (
                <div className="consolidation-bar">
                    <p className="consolidation-count">
                        <strong>{selectedTickets.length}</strong> tickets selecionados
                    </p>
                    <button
                        className="premium-btn"
                        onClick={() => {
                            const empresa = filteredGroups.find(g =>
                                g.tickets.some((t: any) => selectedTickets.includes(t.id))
                            );
                            if (empresa) handleConsolidate(empresa.name);
                        }}
                        disabled={consolidating}
                        style={{ padding: '0.6rem 1.5rem', fontSize: '0.85rem' }}
                    >
                        <Layers size={16} />
                        {consolidating ? 'Consolidando...' : 'Consolidar'}
                    </button>
                    <button className="btn-clear" onClick={() => setSelectedTickets([])}>
                        <X size={14} style={{ marginRight: '0.3rem' }} /> Limpar
                    </button>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
