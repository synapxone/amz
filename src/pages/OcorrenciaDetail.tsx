import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { ArrowLeft, Save, CheckCircle, Clock, Volume2, HardDrive, Settings, User, RotateCcw, Edit3, Search, ChevronDown } from 'lucide-react';

// ─── Interface de perfil para o dropdown ──────────────
interface ProfileOption {
    id: string;
    full_name: string;
    role: string;
    email?: string;
}

const OcorrenciaDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { profile } = useAuth();

    const [atendimento, setAtendimento] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // Form States
    const [diretriz, setDiretriz] = useState('');
    const [prioridade, setPrioridade] = useState('normal');
    const [responsavel, setResponsavel] = useState('');
    const [urgenciaIa, setUrgenciaIa] = useState('normal');
    const [tempoSlaHr, setTempoSlaHr] = useState('24');

    const [saving, setSaving] = useState(false);
    const [editMode, setEditMode] = useState(false);

    // ─── Dropdown de Responsáveis ─────────────────────
    const [users, setUsers] = useState<ProfileOption[]>([]);
    const [userSearch, setUserSearch] = useState('');
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Fecha dropdown ao clicar fora
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Busca usuários cadastrados
    const fetchUsers = async () => {
        const { data } = await supabase
            .from('profiles')
            .select('id, full_name, role, email')
            .order('full_name', { ascending: true });
        if (data) setUsers(data);
    };

    const fetchAtendimento = async () => {
        const { data } = await supabase.from('atendimentos').select('*').eq('id', id).single();
        if (data) {
            setAtendimento(data);
            setDiretriz(data.diretriz_tratamento || '');
            setPrioridade(data.prioridade || data.urgencia_inicial || 'normal');
            setResponsavel(data.responsavel_tecnico || '');
            setUrgenciaIa(data.urgencia_inicial || 'normal');
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchAtendimento();
        fetchUsers();
    }, [id]);

    // Filtra usuários conforme o que foi digitado no campo de busca
    const filteredUsers = users.filter(u =>
        u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email?.toLowerCase().includes(userSearch.toLowerCase())
    );

    // Seleciona um responsável do dropdown
    const selectResponsavel = (user: ProfileOption) => {
        setResponsavel(user.full_name);
        setUserSearch('');
        setShowDropdown(false);
    };

    // ─── Disparo de Webhook ──────────────────────────
    const dispararWebhooks = async (payload: Record<string, any>) => {
        try {
            const { data: webhooks } = await supabase
                .from('webhooks')
                .select('url, name');

            if (!webhooks || webhooks.length === 0) return;

            const promises = webhooks.map(wh =>
                fetch(wh.url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        evento: 'diretrizes_salvas',
                        webhook_name: wh.name,
                        timestamp: new Date().toISOString(),
                        analista: profile?.full_name || profile?.email || 'desconhecido',
                        ...payload
                    }),
                }).catch(err => console.warn(`Webhook ${wh.name} falhou:`, err.message))
            );

            await Promise.allSettled(promises);
        } catch (err) {
            console.warn('Erro ao disparar webhooks:', err);
        }
    };

    const handleSaveDiretrizes = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        const dataLimite = new Date();
        dataLimite.setHours(dataLimite.getHours() + parseInt(tempoSlaHr));

        const updatePayload = {
            diretriz_tratamento: diretriz,
            prioridade: prioridade,
            responsavel_tecnico: responsavel,
            sla_prazo: dataLimite.toISOString(),
            status: 'em_atendimento',
            id_analista: profile?.id
        };

        const { error } = await supabase.from('atendimentos').update(updatePayload).eq('id', id);

        if (!error) {
            await supabase.from('atendimentos_log').insert([{
                id_atendimento: id,
                campo_alterado: 'status',
                valor_anterior: atendimento.status,
                valor_novo: 'em_atendimento',
                id_usuario: profile?.id
            }]);

            // Dispara webhook com os dados da ocorrência
            await dispararWebhooks({
                ocorrencia_id: id,
                tipo: 'novo_atendimento',
                ...updatePayload,
                tipo_ocorrencia: atendimento.tipo_ocorrencia,
                sintese_fato: atendimento.sintese_fato,
                camara_relacionada: atendimento.camara_relacionada,
                transcricao_bruta: atendimento.transcricao_bruta,
            });

            await fetchAtendimento();
            setEditMode(false);
        }

        setSaving(false);
    };

    const handleResolve = async () => {
        setSaving(true);
        const { error } = await supabase.from('atendimentos').update({
            status: 'resolvido',
        }).eq('id', id);

        if (!error) {
            await supabase.from('atendimentos_log').insert([{
                id_atendimento: id,
                campo_alterado: 'status',
                valor_anterior: atendimento.status,
                valor_novo: 'resolvido',
                id_usuario: profile?.id
            }]);

            await dispararWebhooks({
                ocorrencia_id: id,
                tipo: 'ocorrencia_resolvida',
                status: 'resolvido',
                responsavel_tecnico: atendimento.responsavel_tecnico,
                tipo_ocorrencia: atendimento.tipo_ocorrencia,
                sintese_fato: atendimento.sintese_fato,
            });

            await fetchAtendimento();
        }
        setSaving(false);
    };

    const handleReopen = async () => {
        setSaving(true);
        const { error } = await supabase.from('atendimentos').update({
            status: 'em_atendimento',
        }).eq('id', id);

        if (!error) {
            await supabase.from('atendimentos_log').insert([{
                id_atendimento: id,
                campo_alterado: 'status',
                valor_anterior: atendimento.status,
                valor_novo: 'em_atendimento',
                id_usuario: profile?.id
            }]);

            await dispararWebhooks({
                ocorrencia_id: id,
                tipo: 'ocorrencia_reaberta',
                status: 'em_atendimento',
                responsavel_tecnico: atendimento.responsavel_tecnico,
                tipo_ocorrencia: atendimento.tipo_ocorrencia,
            });

            await fetchAtendimento();
        }
        setSaving(false);
    };

    const handleUpdateDiretrizes = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);

        const dataLimite = new Date();
        dataLimite.setHours(dataLimite.getHours() + parseInt(tempoSlaHr));

        const updatePayload = {
            diretriz_tratamento: diretriz,
            prioridade: prioridade,
            responsavel_tecnico: responsavel,
            sla_prazo: dataLimite.toISOString(),
        };

        const { error } = await supabase.from('atendimentos').update(updatePayload).eq('id', id);

        if (!error) {
            await dispararWebhooks({
                ocorrencia_id: id,
                tipo: 'diretrizes_atualizadas',
                ...updatePayload,
                tipo_ocorrencia: atendimento.tipo_ocorrencia,
                sintese_fato: atendimento.sintese_fato,
            });

            await fetchAtendimento();
            setEditMode(false);
        }
        setSaving(false);
    };

    if (loading) return <div className="flex-center" style={{ minHeight: '50vh' }}>Carregando ocorrência...</div>;
    if (!atendimento) return <div className="flex-center" style={{ minHeight: '50vh' }}>Ocorrência não encontrada.</div>;

    const isHardware = atendimento.tipo_ocorrencia === 'hardware';
    const hasDirectrizes = atendimento.status === 'em_atendimento' || atendimento.status === 'resolvido';
    const showForm = !hasDirectrizes || editMode;

    const slaDeadline = atendimento.sla_prazo ? new Date(atendimento.sla_prazo) : null;
    const slaExpired = slaDeadline && slaDeadline < new Date();

    return (
        <div className="ocorrencia-page">
            <button onClick={() => navigate('/')} className="back-btn">
                <ArrowLeft size={16} /> Voltar para Fila
            </button>

            <div className="ocorrencia-header">
                <div>
                    <h1 className="ocorrencia-title">Ocorrência #{atendimento.id.slice(0, 8)}</h1>
                    <div className="ocorrencia-meta">
                        <span style={{ color: 'var(--text-muted)' }}>{new Date(atendimento.created_at).toLocaleString()}</span>
                        <span style={{ color: 'var(--text-muted)' }}>|</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: isHardware ? 'var(--primary)' : 'var(--secondary)', fontWeight: 600 }}>
                            {isHardware ? <HardDrive size={12} /> : <Settings size={12} />}
                            {atendimento.tipo_ocorrencia?.toUpperCase() || 'NÃO DEFINIDO'}
                        </span>
                    </div>
                </div>

                <div className={`status-badge status-${atendimento.status}`}>
                    {atendimento.status?.replace('_', ' ')}
                </div>
            </div>

            <div className="ocorrencia-grid">

                {/* Coluna 1: Relatório e Transcrição */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div className="premium-card">
                        <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Volume2 size={16} color="var(--primary)" /> Análise da IA
                        </h2>

                        <div style={{ background: 'var(--bg-deep)', padding: '1rem', borderRadius: 'var(--radius)', border: '1px solid var(--glass-border)' }}>
                            <p style={{ fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>{atendimento.sintese_fato || <em>Síntese pendente ou não gerada.</em>}</p>
                        </div>

                        <div className="detail-info-grid">
                            <div className="detail-info-box">
                                <span className="detail-info-label">Câmara Detectada</span>
                                <span className="detail-info-value">{atendimento.camara_relacionada || '--'}</span>
                            </div>
                            <div className="detail-info-box">
                                <span className="detail-info-label">Urgência (IA)</span>
                                <span className="detail-info-value" style={{ color: urgenciaIa === 'urgente' ? 'var(--danger)' : 'var(--text-primary)' }}>{urgenciaIa.toUpperCase()}</span>
                            </div>
                        </div>
                    </div>

                    <div className="premium-card" style={{ opacity: 0.8 }}>
                        <h2 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.8rem' }}>Transcrição Bruta Original</h2>
                        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.5 }}>
                            "{atendimento.transcricao_bruta || 'Ocorreu uma falha na transcrição ou o áudio estava vazio.'}"
                        </p>
                    </div>
                </div>

                {/* Coluna 2: Ação do Analista */}
                <div>
                    {showForm ? (
                        <div className="premium-card sla-card">
                            <h2 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <CheckCircle size={18} color="var(--secondary)" /> {editMode ? 'Editar Diretrizes' : 'Diretrizes de SLA'}
                            </h2>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                                {editMode ? 'Atualize o plano de ação e prazos.' : 'Assuma o controle. Descreva como este problema deve ser resolvido e em quanto tempo.'}
                            </p>

                            <form onSubmit={editMode ? handleUpdateDiretrizes : handleSaveDiretrizes} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label className="sla-label">Ação Necessária (Diretriz)</label>
                                    <textarea
                                        className="input-field"
                                        rows={4}
                                        placeholder="Detalhe o plano de ação..."
                                        value={diretriz}
                                        onChange={e => setDiretriz(e.target.value)}
                                        required
                                        style={{ resize: 'vertical' }}
                                    />
                                </div>

                                <div className="sla-form-row">
                                    {/* ─── Dropdown de Responsável com busca ─── */}
                                    <div ref={dropdownRef} style={{ position: 'relative' }}>
                                        <label className="sla-label">Responsável Técnico</label>
                                        <div
                                            className="input-field"
                                            onClick={() => setShowDropdown(!showDropdown)}
                                            style={{
                                                display: 'flex', alignItems: 'center', gap: '0.5rem',
                                                cursor: 'pointer', paddingLeft: '0.8rem', minHeight: '42px',
                                            }}
                                        >
                                            <User size={14} color="var(--text-muted)" />
                                            <span style={{ flex: 1, color: responsavel ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                                                {responsavel || 'Selecione um responsável...'}
                                            </span>
                                            <ChevronDown size={14} color="var(--text-muted)" style={{ transition: '0.2s', transform: showDropdown ? 'rotate(180deg)' : 'none' }} />
                                        </div>

                                        {/* Campo hidden para validação HTML */}
                                        <input type="hidden" value={responsavel} required />

                                        {showDropdown && (
                                            <div className="responsavel-dropdown">
                                                <div className="responsavel-search-box">
                                                    <Search size={14} color="var(--text-muted)" />
                                                    <input
                                                        type="text"
                                                        placeholder="Buscar por nome ou e-mail..."
                                                        value={userSearch}
                                                        onChange={e => setUserSearch(e.target.value)}
                                                        autoFocus
                                                        className="responsavel-search-input"
                                                    />
                                                </div>
                                                <div className="responsavel-list">
                                                    {filteredUsers.length === 0 ? (
                                                        <div className="responsavel-empty">Nenhum usuário encontrado</div>
                                                    ) : (
                                                        filteredUsers.map(u => (
                                                            <div
                                                                key={u.id}
                                                                className={`responsavel-item ${responsavel === u.full_name ? 'selected' : ''}`}
                                                                onClick={() => selectResponsavel(u)}
                                                            >
                                                                <div className="responsavel-avatar">
                                                                    {u.full_name?.charAt(0)?.toUpperCase() || '?'}
                                                                </div>
                                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                                    <div className="responsavel-name">{u.full_name || 'Sem nome'}</div>
                                                                    <div className="responsavel-email">{u.email || ''}</div>
                                                                </div>
                                                                <span className="responsavel-role">{u.role}</span>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div>
                                        <label className="sla-label">Prioridade Final</label>
                                        <select className="input-field" value={prioridade} onChange={e => setPrioridade(e.target.value)}>
                                            <option value="baixa">Baixa</option>
                                            <option value="normal">Normal</option>
                                            <option value="urgente">Urgente</option>
                                        </select>
                                    </div>
                                </div>

                                <div style={{ background: 'var(--bg-deep)', padding: '1rem', borderRadius: 'var(--radius)', border: '1px solid var(--glass-border)' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                        <Clock size={14} /> Definir Prazo SLA Máximo
                                    </label>
                                    <select className="input-field" value={tempoSlaHr} onChange={e => setTempoSlaHr(e.target.value)}>
                                        <option value="4">4 Horas (Crítico)</option>
                                        <option value="12">12 Horas</option>
                                        <option value="24">24 Horas (1 Dia)</option>
                                        <option value="48">48 Horas (2 Dias)</option>
                                        <option value="72">72 Horas (3 Dias)</option>
                                    </select>
                                </div>

                                <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                                    <button type="submit" className="premium-btn" disabled={saving} style={{ flex: 1 }}>
                                        {saving ? 'Salvando...' : <><Save size={16} /> {editMode ? 'Salvar Alterações' : 'Confirmar & Iniciar Atendimento'}</>}
                                    </button>
                                    {editMode && (
                                        <button type="button" className="btn-clear" onClick={() => setEditMode(false)} style={{ padding: '0.8rem 1.2rem' }}>
                                            Cancelar
                                        </button>
                                    )}
                                </div>
                            </form>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                            {/* Resumo das Diretrizes Preenchidas */}
                            <div className="premium-card sla-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                    <h2 style={{ fontSize: '1.1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                                        <CheckCircle size={18} color="var(--success)" /> Diretrizes Definidas
                                    </h2>
                                    <button onClick={() => setEditMode(true)} className="ticket-detail-btn">
                                        <Edit3 size={14} /> Editar
                                    </button>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    <div>
                                        <span className="detail-info-label">Plano de Ação</span>
                                        <p style={{ fontSize: '0.9rem', lineHeight: 1.6, margin: '0.3rem 0 0', background: 'var(--bg-deep)', padding: '0.8rem', borderRadius: '0.5rem' }}>
                                            {atendimento.diretriz_tratamento || '--'}
                                        </p>
                                    </div>

                                    <div className="detail-info-grid">
                                        <div className="detail-info-box">
                                            <span className="detail-info-label">Responsável</span>
                                            <span className="detail-info-value">{atendimento.responsavel_tecnico || '--'}</span>
                                        </div>
                                        <div className="detail-info-box">
                                            <span className="detail-info-label">Prioridade</span>
                                            <span className="detail-info-value" style={{ color: atendimento.prioridade === 'urgente' ? 'var(--danger)' : 'var(--text-primary)', textTransform: 'uppercase' }}>
                                                {atendimento.prioridade || '--'}
                                            </span>
                                        </div>
                                    </div>

                                    {slaDeadline && (
                                        <div className="detail-info-box" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <Clock size={14} color={slaExpired ? 'var(--danger)' : 'var(--text-muted)'} />
                                            <div>
                                                <span className="detail-info-label">Prazo SLA</span>
                                                <span className="detail-info-value" style={{ color: slaExpired ? 'var(--danger)' : 'var(--text-primary)' }}>
                                                    {slaDeadline.toLocaleString()}
                                                    {slaExpired && ' (EXPIRADO)'}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Ações */}
                            <div className="premium-card">
                                <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Ações</h2>
                                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                                    {atendimento.status === 'em_atendimento' && (
                                        <button onClick={handleResolve} disabled={saving} className="premium-btn" style={{ flex: 1 }}>
                                            {saving ? 'Salvando...' : <><CheckCircle size={16} /> Marcar como Resolvido</>}
                                        </button>
                                    )}
                                    {atendimento.status === 'resolvido' && (
                                        <button onClick={handleReopen} disabled={saving} className="btn-reopen" style={{ flex: 1 }}>
                                            {saving ? 'Salvando...' : <><RotateCcw size={16} /> Reabrir Atendimento</>}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default OcorrenciaDetail;
