import { useEffect, useRef, useState, createContext, useContext } from 'react';
import { supabase } from '../lib/supabase';

interface AuthContextType {
    user: any;
    profile: any;
    loading: boolean;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const loadProfile = async (userId: string) => {
    try {
        const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();
        return data ?? { role: 'user' };
    } catch {
        return { role: 'user' };
    }
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<any>(null);
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const mounted = useRef(true);

    useEffect(() => {
        mounted.current = true;

        // 1) Leitura rápida da sessão do localStorage (sem lock, sem rede)
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (!mounted.current) return;
            setUser(session?.user ?? null);
            setLoading(false);

            if (session?.user) {
                loadProfile(session.user.id).then(p => {
                    if (mounted.current) setProfile(p);
                });
            }
        }).catch(() => {
            if (mounted.current) setLoading(false);
        });

        // 2) Escuta mudanças futuras (login, logout, token refresh)
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
            if (!mounted.current) return;

            // Ignora INITIAL_SESSION — já tratado pelo getSession acima
            if (event === 'INITIAL_SESSION') return;

            setUser(session?.user ?? null);

            if (session?.user) {
                const p = await loadProfile(session.user.id);
                if (mounted.current) setProfile(p);
            } else {
                setProfile(null);
            }
        });

        return () => {
            mounted.current = false;
            subscription.unsubscribe();
        };
    }, []);

    const signOut = async () => {
        setUser(null);
        setProfile(null);
        await supabase.auth.signOut();
        window.location.hash = '#/login';
    };

    return (
        <AuthContext.Provider value={{ user, profile, loading, signOut }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
