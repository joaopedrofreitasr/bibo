# Float

Plataforma de interação escolar com IA — comunicação (estilo Slack/Discord/Teams),
aprendizagem personalizada (inspirada no Google Learn Your Way) e professores de IA
que **apoiam, não substituem** os professores da escola.

> O nome "Float" é provisório: ele vive em `lib/config/brand.ts` (ou `NEXT_PUBLIC_APP_NAME`).

Regras de arquitetura, segurança e IA: veja [`CLAUDE.md`](./CLAUDE.md).
Decisões registradas: [`docs/adr`](./docs/adr).

## Status

| Etapa | Conteúdo | Situação |
|---|---|---|
| 0. Fundação | Auth por convite, papéis, escolas, RLS, auditoria, consentimento, layout | ✅ |
| 1. Comunicação | Canais, mensagens realtime, anexos, comunicados, equipe, moderação | ⏳ próxima |
| 2. Gestão escolar | Turmas, agenda, caixa de ideias, portal dos responsáveis | — |
| 3. Conteúdo com IA | `/lib/ai`, RAG, tutor, estúdio do professor, aprovação | — |
| 4. Voz e vídeo | Salas LiveKit, professor de IA por voz, videoaulas | — |
| 5. Inteligência | Trilhas adaptativas, analytics, bem-estar, portfólio | — |

## Rodando localmente

Pré-requisitos: Node 22+, Docker (para o Supabase local).

```bash
npm install
npx supabase start          # sobe Postgres + Auth + API locais e aplica as migrações
npx supabase status         # mostra URL, anon key e service_role key
cp .env.example .env.local  # preencha com os valores do status
```

Crie a escola e o primeiro administrador:

```bash
SCHOOL_NAME="Colégio Exemplo" SCHOOL_SLUG=colegio-exemplo \
ADMIN_NAME="Maria Souza" ADMIN_EMAIL=admin@exemplo.com ADMIN_PASSWORD='troque1234' \
npm run bootstrap
```

```bash
npm run dev                 # http://localhost:3000
```

### Fluxo de acesso

1. A administração/secretaria entra e gera **convites** em *Administração → Convites*.
2. A pessoa abre o link, define a senha (com e-mail **ou** telefone) e aceita os termos.
3. **Aluno menor de 18 anos** fica "aguardando consentimento" até o responsável autorizar.
4. O responsável recebe convite vinculado ao aluno e autoriza em *Meus filhos*.

Quem pode convidar quem:

| Quem convida | Pode convidar |
|---|---|
| Administração | todos |
| Direção | todos, exceto administração |
| Coordenação, Secretaria | alunos, responsáveis, professores |
| Demais | ninguém |

## Testes

```bash
npm run test        # unitários (Vitest)
npm run test:db     # RLS/permissões em SQL — sobe um Postgres temporário automaticamente
npm run lint
npm run typecheck
```

`npm run test:db` também roda contra o Supabase local:
`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:db`.

## Estrutura

```
app/(auth)        login, convite, consentimento, aguardando consentimento
app/(app)         área logada (layout com trilho + barra lateral), início, admin
components/ui     componentes base (padrão shadcn/ui)
components/shell  estrutura de navegação
lib/auth          papéis, sessão, identificador (e-mail/telefone), token de convite
lib/supabase      clientes (server, browser, admin/service-role, proxy) e tipos
lib/i18n          textos pt-BR
lib/validation    esquemas Zod
supabase/         migrações, testes de RLS, config local
docs/adr          decisões de arquitetura
```
