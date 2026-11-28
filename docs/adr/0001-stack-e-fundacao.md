# ADR 0001 — Stack e decisões da Fundação (Etapa 0)

- **Status:** aceito
- **Data:** 2026-11-28

## Contexto

Plataforma escolar para uma escola (Ensino Médio), arquitetada para multi-escola.
Público inclui menores de idade (LGPD, ECA Digital). Stack definida no `CLAUDE.md`.

## Decisões

1. **Next.js 16 (App Router) com Cache Components e Partial Prefetching ligados.**
   O Next 16 indica que ambos serão padrão na próxima major. Consequência: toda leitura
   de sessão fica dentro de `<Suspense>`; o proxy (`proxy.ts`, antigo middleware) apenas
   renova a sessão e redireciona visitantes sem login.

2. **Contas apenas por convite.** Cadastro aberto desligado no Supabase Auth
   (`enable_signup: false`). O servidor cria o usuário via API admin após validar o
   token do convite. O token em claro só existe no link; o banco guarda o SHA-256.

3. **Login por e-mail ou telefone + senha.** Senha com 8+ caracteres, letras e números
   (validado no Zod e no Supabase). Telefone normalizado para E.164 (+55 por padrão).
   O Supabase só habilita login por telefone com um provedor de SMS ligado — mesmo sem
   enviar SMS. No ambiente local usamos valores fictícios do Twilio (`supabase/config.jsonc`);
   **em produção é preciso configurar um provedor real** (Twilio, Vonage etc.).

4. **Permissões no banco.** Papel e status vivem em `profiles`; políticas RLS usam
   funções `SECURITY DEFINER` no schema `private` (não exposto pela API).
   Perfis pendentes/suspensos não têm papel efetivo (`private.my_role()` retorna null).
   Escritas sensíveis (aceite de convite, consentimento, auditoria) só por RPCs com checagem.

5. **Consentimento.** Aluno menor nasce `pending_consent` e só é ativado por
   `grant_consent` do responsável vinculado. Revogar o uso da plataforma volta o aluno
   para pendente. Aluno maior de idade consente por si ao aceitar os termos.

6. **Minimização de dados.** `profiles` guarda só nome de exibição, papel e status.
   Data de nascimento (necessária para a regra do consentimento) fica em
   `profile_private`, visível só ao próprio aluno, responsável e gestão — não a professores.

7. **Auditoria imutável.** `audit_logs` não aceita update/delete nem do service_role.
   Registra: convites criados/aceitos/revogados, mudanças de papel/status, consentimentos.

8. **Isolamento entre escolas** com `school_id` em todas as tabelas e FKs compostas
   `(id, school_id)`, que tornam impossível vincular registros de escolas diferentes.

9. **shadcn/ui escrito à mão.** O registro do shadcn não estava acessível no ambiente de
   desenvolvimento; os componentes seguem o mesmo código-fonte/padrão (Radix + CVA).

10. **Testes de RLS em SQL puro** (`supabase/tests/*.test.sql`), executáveis no Supabase
    local ou num Postgres temporário com um stub mínimo de `auth` — sem depender de Docker no CI.

## Pendências conhecidas

- Recuperação de senha (e-mail/SMS) — depende de SMTP/SMS configurados.
- Tema escuro: tokens prontos, falta o seletor.
- Tipos do banco escritos à mão; regenerar com `supabase gen types` quando houver projeto.
- Páginas de Termos de Uso e Política de Privacidade (texto jurídico da escola).
