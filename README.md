# Oficina Luthier - Gestão Mobile-First

Aplicativo de gestão projetado especificamente para oficinas de lutheria (construção, manutenção e reparo de instrumentos de cordas e clássicos). O celular é a plataforma principal, com alvos de toque generosos, zona do polegar e fluxo otimizado para o luthier na bancada e o atendente no balcão.

> Front-end ainda **não ligado ao backend real** (`srv-lutheria`): a autenticação é um mock em memória (`server/`) e os dados de negócio ficam no `localStorage` do aparelho.

---

## ▶️ Como rodar

Pré-requisito: Node.js 22 ou mais recente.

```bash
npm ci          # instala as dependências (package-lock.json)
npm run dev     # app em http://127.0.0.1:3000 (Express + Vite)
npm test        # testes unitários (Vitest)
npm run lint    # tsc (app e servidor) + oxlint
npm run build   # build de produção em dist/
```

Para servir o build: `npm start`. Em produção o servidor se recusa a subir com os usuários demo, a menos que `ENABLE_DEMO_AUTH=true`.

**Contas de demonstração** (em memória, voltam ao padrão quando o servidor reinicia). O login aceita e-mail ou CPF:

| Persona | Perfil | E-mail | CPF | Senha |
|---|---|---|---|---|
| Armando | Luthier / Dono | `armando.luthier@oficina.com` | `123.456.789-09` | `Luthier@2026` |
| Mariana | Atendente / Balcão | `mariana.balcao@oficina.com` | `234.567.890-92` | `Balcao@2026` |
| Lucas | Cliente | `lucas.silveira@guitar.com` | `321.654.987-91` | `Cliente@2026` |

Cinco senhas erradas bloqueiam a conta por 15 minutos. Sair (logout) apaga os dados de negócio guardados no aparelho.

**Variáveis do servidor** (defina no terminal; nenhum `.env` é carregado — veja `.env.example`): `HOST` e `PORT` (padrão `127.0.0.1:3000`), `ENABLE_DEMO_AUTH`, `TRUST_PROXY` (atrás de proxy reverso), `DISABLE_HMR`, `BACKEND_URL` e `BACKEND_MANAGEMENT_URL` (backend real, abaixo).

---

## 🔌 Rodando com o backend local

O servidor do front tem um proxy: `/backend/*` vai para o backend `srv-lutheria`, sem o prefixo (`/backend/customers` → `http://localhost:8080/customers`). O navegador só fala com o front, na mesma origem, então não há CORS, e o front pode ser aberto em `127.0.0.1:3000`. As telas ainda usam o mock e o `localStorage`. O proxy serve para testar chamadas reais pelo cliente `src/services/backendApi.ts`.

1. **Suba o backend** com `docker compose`, no repositório `srv-lutheria`:

   ```bash
   mvn install -DskipTests
   docker compose up --build    # API em :8080, actuator em :8081, e-mails em http://localhost:8025
   ```

2. **Suba o front** apontando para ele:

   ```powershell
   # PowerShell
   $env:BACKEND_URL = "http://localhost:8080"; npm run dev
   ```

   ```bash
   # bash
   BACKEND_URL=http://localhost:8080 npm run dev
   ```

   O terminal mostra `Proxy /backend → http://localhost:8080`.

3. **Confira a conexão:** `curl http://127.0.0.1:3000/api/backend-health` deve responder `{"backend":"up"}`. A resposta `down` quer dizer que o actuator não respondeu, e `unconfigured` quer dizer que `BACKEND_URL` não foi definida.

4. **Cadastre uma luthieria** pelo proxy (devolve os tokens JWT):

   ```bash
   curl -X POST http://127.0.0.1:3000/backend/auth/register -H 'Content-Type: application/json' -d '{
     "workshop": {"name": "Oficina do Armando"},
     "owner": {"name": "Armando", "email": "armando@oficina.com", "password": "SenhaForte@2026",
               "cpf": "529.982.247-25", "phone": "(11) 98765-4321"}}'
   ```

   ```powershell
   # PowerShell
   $body = @{
     workshop = @{ name = "Oficina do Armando" }
     owner    = @{ name = "Armando"; email = "armando@oficina.com"; password = "SenhaForte@2026";
                   cpf = "529.982.247-25"; phone = "(11) 98765-4321" }
   } | ConvertTo-Json
   Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3000/backend/auth/register -ContentType "application/json" -Body $body
   ```

| Variável | Padrão | Efeito |
|---|---|---|
| `BACKEND_URL` | não definida | Liga o proxy `/backend/*`. Sem ela, `/backend/*` responde `503` e só o mock funciona. |
| `BACKEND_MANAGEMENT_URL` | `http://localhost:8081` | Base do actuator usado por `/api/backend-health`. No perfil `prod` (compose) ele fica na porta 8081. |

Com o backend em perfil dev (`java -jar`, H2), o actuator fica na própria 8080. Nesse caso, defina também `BACKEND_MANAGEMENT_URL=http://localhost:8080`.

Se o backend estiver fora do ar, o proxy responde `502`. Se não responder em 10 s, responde `504`. Os dois em `application/problem+json`.

---

## 🎯 Decisões de UX e Ergonomia Mobile

1. **Zona do Polegar Prioritária**:
   - Navegação inferior fixa com **5 abas essenciais**: `Hoje`, `OS`, `+ Nova OS (FAB central elevado)`, `Clientes`, `Estoque` e `Mais`.
   - Botões de ação principal (Avançar Status, Tirar Foto, Aprovar Orçamento) posicionados na metade inferior da tela.

2. **Alvos de Toque $\ge 48$px**:
   - Espaçamento calibrado para toque fácil mesmo com luvas finas de látex ou mãos com resíduos de lixa, cola e verniz.

3. **Fluxo de Abertura de OS em < 60 segundos (3 Passos)**:
   - **Passo 1**: Selecionar ou criar cliente rapidamente com máscara de telefone.
   - **Passo 2**: Instrumento + **Foto Primeiro** (câmera ao vivo ou galeria) + **Ditado por voz** no defeito relatado.
   - **Passo 3**: Seleção de serviços pré-configurados + prazo estimado + confirmação imediata.

4. **Modo Bancada (Workbench Mode)**:
   - Interface de altíssimo contraste e botões extragrandes ($\ge 64$px).
   - Cronômetro/timer integrado para tempo de cura de cola (Titebond 30 min, cianoacrilato, verniz goma-laca).
   - Checklist de serviços em 1 toque.

5. **Portal do Cliente Sem Senha**:
   - Acompanhamento via link único e token seguro (ex: `FNDR-1042-LS`).
   - Linha do tempo com fotos de antes e depois.
   - Botão de **Aprovação de Orçamento em 1 toque** com feedback comemorativo.

6. **Offline-First**:
   - Persistência contínua com armazenamento local.
   - Alternador no cabeçalho para simular perda de sinal e sincronização com fila de requisições.

---

## 👥 Personas Disponíveis para Teste

Entre com uma das contas acima. A equipe (luthier e atendente) pode trocar de perfil pelo menu do cabeçalho, confirmando a senha do perfil de destino; o cliente vê só o portal:
1. **Luthier / Dono (Armando)**: Visão de bancada, avanço de status, controle de peças e financeiro.
2. **Atendente / Balcão (Mariana)**: Abertura rápida de OS, contato via WhatsApp em 1 toque, check-in.
3. **Cliente (Lucas Silveira)**: Portal simplificado de acompanhamento e aprovação de orçamento.

---

## 📦 Módulos do Sistema

1. **Hoje (Dashboard)**: Métricas do dia, prazos críticos, alertas de estoque baixo e atalhos rápidos.
2. **Ordens de Serviço**: Lista e modo Kanban com filtros de status (`Recebido` → `Diagnóstico` → `Orçamento` → `Aguardando aprovação` → `Em execução` → `Pronto` → `Entregue`).
3. **Clientes**: Cadastro, histórico de instrumentos e atalhos de ligação e WhatsApp em 1 toque.
4. **Instrumentos**: Ficha técnica com tipo, marca, modelo, ano, calibre de cordas e afinação.
5. **Estoque**: Peças, cordas, madeiras e insumos com leitor de código de barras/QR pela câmera e ajuste rápido (+1 / -1).
6. **Agenda**: Visualização de entregas e compromissos.
7. **Financeiro**: Resumo mensal, formas de pagamento (Pix, cartão, dinheiro) e recibos.
8. **Mensagens**: Gerador de textos prontos para WhatsApp.
