# Synapx Report - Reboot v1.0

## Visão Geral
Sistema de relatórios inteligentes com captura por voz (Groq API) e armazenamento em tempo real (Supabase).
Este projeto foi reiniciado do zero em 09/03/2026 para garantir uma arquitetura limpa e performance otimizada.

## Stack Tecnológica
- **Frontend:** React + Vite + TypeScript
- **Estilização:** Vanilla CSS (Sistema de Design Premium)
- **Backend:** Supabase (Auth, Database, RLS)
- **IA/Voz:** Groq Cloud API (Whisper-large-v3)
- **Roteamento:** React Router DOM (HashRouter para suporte FTP)

## Estrutura de Pastas
- `/src/lib/supabase.ts`: Configuração do cliente.
- `/src/contexts/AuthContext.tsx`: Gerenciamento global de sessão e perfil.
- `/src/index.css`: Sistema de tokens e design glassmorphism.

## Próximos Passos
1. Implementar Tela de Login Premium.
2. Implementar Dashboard com Gravação de Áudio.
3. Restaurar lógica de Webhooks de Superadmin.
