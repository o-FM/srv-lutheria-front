---
id: project-context
status: approved
owner: maestro
updated: 2026-12-13
---

# Contexto do projeto: srv-lutheria-front

## Visão
Front-end mobile-first da "Oficina Luthier", para oficinas de lutheria (construção, manutenção e reparo de instrumentos de corda). Atende o luthier na bancada, o atendente no balcão e o cliente por um portal sem senha: ordens de serviço (OS) com fotos e orçamento, clientes e instrumentos, estoque com leitura de código de barras e modo bancada. O celular é a plataforma principal. Hoje o app roda com auth mock e dados no `localStorage`, ainda sem ligação com o backend real `srv-lutheria`.

## Stack
| Camada | Tecnologia | Versão |
|---|---|---|
| Linguagem | TypeScript (compilador nativo `typescript@7`) | 7.0.2 |
| Framework | React + Vite + Tailwind CSS v4 (`@tailwindcss/vite`), ícones `lucide-react` | React 19.3, Vite 8.3, Tailwind 4.3 |
| Servidor (mock) | Express executado com `tsx` (`server.ts` → `server/`) | Express 4.22 |
| Testes / lint | Vitest; oxlint (hooks + jsx-a11y, warnings falham). Sem ESLint e sem Prettier | Vitest 4.1, oxlint 1.93 |
| Runtime | Node.js ≥ 22 (README) | 22+ |
| Banco | Nenhum no front: dados de negócio no `localStorage` (`luthier_*`); auth em memória no servidor mock | — |
| Mensageria | Nenhuma | — |
| Backend real | `srv-lutheria` (Spring Boot, repo separado), ainda não integrado | — |
| Infra/Cloud | A definir (hospedagem, deploy e CI ainda não escolhidos; não há `.github/`) | — |

## Comandos
| Ação | Comando |
|---|---|
| instalar | `npm ci` (o `package-lock.json` é o único lockfile) |
| build | `npm run build` (→ `dist/`) |
| test | `npm test` (`npm run test:watch` durante o desenvolvimento) |
| lint | `npm run lint` (`tsc --noEmit` do app e do servidor + oxlint) |
| run local | `npm run dev` → http://127.0.0.1:3000 |
| produção | `npm start` (serve `dist/`; exige `ENABLE_DEMO_AUTH=true` com os usuários demo) |

**Definição de pronto:** `npm run lint`, `npm test` e `npm run build` passam.

## Estrutura do código
| Pasta | Conteúdo |
|---|---|
| `server.ts`, `server/` | Servidor Express: serve a SPA e o mock de auth em `/api/auth/*` (login por e-mail/CPF, sessões, rate limit, re-auth, auditoria, permissões). Tudo em memória. |
| `src/App.tsx`, `src/main.tsx` | Entrada. `AuthProvider` → `AppProvider` → `AuthGuard` → `MainLayout`; telas e modais carregados com `React.lazy`. |
| `src/context/` | `AuthContext`, `AppProvider` (Toast → Camera → Ui → Data) e `context/data/` com as ações de domínio em hooks. |
| `src/services/authApi.ts` | Único módulo que chama `fetch`. |
| `src/domain/` | Regras de negócio puras e testadas (transições de OS, orçamento, saldo, totais, agenda). |
| `src/utils/`, `src/hooks/` | Helpers puros testados (CPF, telefone, formatação, storage) e hooks reutilizáveis. |
| `src/types/` | Tipos de domínio (enums em pt-BR minúsculo, iguais aos do backend). |
| `src/components/<feature>/` | Uma pasta por feature (`home`, `orders`, `clients`, `stock`, `more`, `workbench`, `client-portal`, `auth`, `common`) + `ui/` compartilhado. |
| `src/data/seedData.ts` | Dados demo (isento do limite de 400 linhas). |

## Convenções específicas do projeto
- Tudo em português do Brasil: UI, documentação e comentários.
- Sem router: navegação por `activeTab` no `UiContext`; modais e sheets abertos por estado de contexto e renderizados uma vez em `App.tsx`.
- Permissões: usar `usePermissions()`; regras duplicadas entre `src/utils/permissions.ts` e o servidor (`/api/auth/permissions`), que precisam ficar em sincronia. Esconder na UI não é controle de acesso.
- Ações sensíveis passam por re-autenticação (`ReauthBottomSheet` → ticket).
- Estado imutável; escritas de domínio pelos helpers `mutate*` do `DataContext`.
- Arquivos com menos de 400 linhas; listas longas com `useListLimit` (50 por vez).
- Ergonomia mobile é requisito: alvos de toque ≥ 48 px (≥ 64 px no modo bancada), ações principais na metade inferior, abrir uma OS em menos de 60 s em 3 passos.
- Tema claro/escuro por tokens semânticos (`bg-surface`, `text-ink`…); sem `backdrop-blur` em overlays.
- CPF mascarado na saída (`***.982.247-**`).
- Imports relativos (o alias `@/` aponta para a raiz do repo).
- Silenciar lint só com `// oxlint-disable-next-line <regra> -- <motivo>`.
- Não remover `DISABLE_HMR` do `vite.config.ts`.

## Integrações externas
- **`srv-lutheria` (planejada):** API Spring Boot com JWT stateless (access 15 min + refresh), rotas `/auth/**`, multi-tenant (`tid` no JWT, um tenant por oficina), erros RFC 9457 `application/problem+json`, perfis `ADMIN`, `LUTHIER`, `ATENDENTE`, `ESTOQUISTA`; clientes sem login, pelo portal `/portal/orders/{token}`. Contrato em `docs/openapi.json` e `docs/api.md` do repo do backend.
- APIs do navegador: câmera, leitura de código de barras, SpeechRecognition (ditado), AudioContext, vibração.
- Link de WhatsApp para contato com o cliente (`src/utils/whatsapp.ts`).

## Restrições
- O front não está ligado ao backend: rotas, auth, perfis e formato de erro do mock diferem do backend real (ver CLAUDE.md, "Backend integration status").
- LGPD: CPF e dados pessoais de clientes; dados de negócio no aparelho são apagados no logout. Sem outros requisitos de privacidade definidos por enquanto.
- Fotos guardadas como data URL no `localStorage` podem estourar a cota (IndexedDB não foi feito).
- Pendentes manuais: passada de acessibilidade com axe/TalkBack/VoiceOver e teste de câmera real em celular.
- Sem meta de cobertura de testes por enquanto (não é medida) e sem CI.

## Glossário do domínio
| Termo | Significado |
|---|---|
| OS | Ordem de serviço: um instrumento entregue para um serviço, com status, fotos, orçamento e pagamentos. |
| Luthier | Quem constrói e repara instrumentos; perfil dono/admin no app. |
| Atendente | Perfil de balcão: abre OS, cadastra clientes, recebe pagamentos. |
| Cliente | Dono do instrumento; acompanha a OS e aprova o orçamento pelo portal. |
| Portal do cliente | Página sem senha, acessada por link com token (ex.: `FNDR-1042-LS`). |
| Orçamento | Valor proposto para a OS; status `aguardando_aprovacao` até o cliente aprovar. |
| Modo bancada | Tela de alto contraste para o luthier trabalhar, com checklist e cronômetro de cura de cola/verniz. |
| Re-autenticação | Confirmação de senha antes de ação sensível; gera ticket de uso único (5 min). |
| Tenant | Oficina, no backend real; cada uma isola seus dados. |
