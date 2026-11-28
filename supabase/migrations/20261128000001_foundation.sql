-- =============================================================================
-- Etapa 0 — Fundação
-- Escolas, perfis com papéis, convites, vínculo responsável↔aluno,
-- consentimentos (LGPD / ECA Digital) e trilha de auditoria.
--
-- Princípios:
--   * Toda tabela de negócio tem school_id e RLS ativo.
--   * Permissões vivem no banco; a UI apenas espelha.
--   * Escritas sensíveis (aceite de convite, consentimento, auditoria) passam por
--     funções SECURITY DEFINER com checagem explícita, nunca por acesso direto.
--   * Funções auxiliares ficam no schema `private`, que não é exposto pela API.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.user_role as enum (
  'student', 'guardian', 'teacher', 'coordinator', 'director', 'secretary', 'admin'
);

create type public.profile_status as enum ('pending_consent', 'active', 'suspended');

create type public.consent_type as enum ('platform_use', 'ai_features', 'voice_features');

-- -----------------------------------------------------------------------------
-- Utilitários
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Menor de idade = menos de 18 anos na data atual.
create function private.is_minor(p_birth_date date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_birth_date is not null and p_birth_date > (current_date - interval '18 years')::date;
$$;

-- -----------------------------------------------------------------------------
-- schools
-- -----------------------------------------------------------------------------
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger schools_set_updated_at
  before update on public.schools
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- profiles (1:1 com auth.users)
-- Contém apenas dados não sensíveis, visíveis dentro da escola conforme o papel.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  role public.user_role not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  status public.profile_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Permite FKs compostas (id, school_id) que impedem vínculos entre escolas.
  unique (id, school_id)
);

create index profiles_school_role_idx on public.profiles (school_id, role);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- profile_private — dados pessoais restritos (minimização: só data de nascimento,
-- necessária para saber se o aluno é menor e exige consentimento).
-- E-mail e telefone já vivem em auth.users e não são duplicados.
-- -----------------------------------------------------------------------------
create table public.profile_private (
  profile_id uuid primary key,
  school_id uuid not null,
  birth_date date check (birth_date is null or birth_date > date '1900-01-01'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, school_id) references public.profiles (id, school_id) on delete cascade
);

create trigger profile_private_set_updated_at
  before update on public.profile_private
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- guardians_students — vínculo responsável ↔ aluno (sempre na mesma escola)
-- -----------------------------------------------------------------------------
create table public.guardians_students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  guardian_id uuid not null,
  student_id uuid not null,
  relationship text check (relationship is null or char_length(relationship) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guardian_id, student_id),
  foreign key (guardian_id, school_id) references public.profiles (id, school_id) on delete cascade,
  foreign key (student_id, school_id) references public.profiles (id, school_id) on delete cascade
);

create index guardians_students_student_idx on public.guardians_students (student_id);

create trigger guardians_students_set_updated_at
  before update on public.guardians_students
  for each row execute function private.set_updated_at();

-- Garante que os papéis do vínculo estão corretos.
create function private.check_guardian_student_roles()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = new.guardian_id and role = 'guardian') then
    raise exception 'guardian_id must reference a guardian profile' using errcode = '23514';
  end if;
  if not exists (select 1 from public.profiles where id = new.student_id and role = 'student') then
    raise exception 'student_id must reference a student profile' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger guardians_students_check_roles
  before insert or update on public.guardians_students
  for each row execute function private.check_guardian_student_roles();

-- -----------------------------------------------------------------------------
-- invitations — contas só nascem por convite da escola.
-- O token em claro nunca é armazenado: guardamos apenas o hash SHA-256.
-- -----------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  role public.user_role not null,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  -- Opcionais: se preenchidos, o aceite deve usar exatamente este contato.
  email text check (email is null or (char_length(email) <= 254 and email = lower(email))),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  -- Somente para alunos: define se é menor e precisa de consentimento.
  birth_date date,
  -- Somente para responsáveis: o aluno ao qual o responsável será vinculado.
  student_id uuid,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (student_id, school_id) references public.profiles (id, school_id),
  check (role <> 'student' or birth_date is not null),
  check (role = 'student' or birth_date is null),
  check (role <> 'guardian' or student_id is not null),
  check (role = 'guardian' or student_id is null),
  check (expires_at > created_at)
);

create index invitations_school_idx on public.invitations (school_id, created_at desc);

create trigger invitations_set_updated_at
  before update on public.invitations
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- consents — consentimentos do responsável (ou do próprio aluno maior de idade)
-- -----------------------------------------------------------------------------
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null,
  granted_by uuid not null,
  type public.consent_type not null,
  policy_version text not null check (char_length(policy_version) between 1 and 40),
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (student_id, school_id) references public.profiles (id, school_id) on delete cascade,
  foreign key (granted_by, school_id) references public.profiles (id, school_id) on delete cascade
);

-- No máximo um consentimento ativo por aluno e tipo.
create unique index consents_one_active_idx
  on public.consents (student_id, type)
  where revoked_at is null;

create trigger consents_set_updated_at
  before update on public.consents
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- audit_logs — somente inserção (via função), leitura restrita à direção/admin.
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action ~ '^[a-z_]+(\.[a-z_]+)+$'),
  target_table text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_school_idx on public.audit_logs (school_id, created_at desc);

-- =============================================================================
-- Funções auxiliares de autorização (usadas pelas políticas RLS)
-- SECURITY DEFINER para ler `profiles` sem recursão de RLS.
-- =============================================================================

-- Escola do usuário atual (qualquer status, exceto perfil removido).
create function private.my_school_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.school_id
  from public.profiles p
  where p.id = auth.uid() and p.deleted_at is null;
$$;

-- Papel do usuário atual — somente se o perfil estiver ATIVO.
-- Perfis pendentes de consentimento ou suspensos não têm papel efetivo.
create function private.my_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid() and p.deleted_at is null and p.status = 'active';
$$;

create function private.has_role(variadic p_roles public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.my_role() = any (p_roles), false);
$$;

-- Equipe escolar (todos os adultos da escola exceto responsáveis).
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('teacher', 'coordinator', 'director', 'secretary', 'admin');
$$;

create function private.is_guardian_of(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('guardian') and exists (
    select 1 from public.guardians_students gs
    where gs.guardian_id = auth.uid() and gs.student_id = p_student_id
  );
$$;

-- Quem pode convidar qual papel (espelhado em lib/auth/roles.ts).
create function private.can_invite(p_role public.user_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case private.my_role()
    when 'admin' then true
    when 'director' then p_role <> 'admin'
    when 'secretary' then p_role in ('student', 'guardian', 'teacher')
    when 'coordinator' then p_role in ('student', 'guardian', 'teacher')
    else false
  end;
$$;

-- Registro de auditoria (actor = usuário atual, quando houver).
create function private.write_audit(
  p_school_id uuid,
  p_action text,
  p_target_table text default null,
  p_target_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (school_id, actor_id, action, target_table, target_id, metadata)
  values (p_school_id, auth.uid(), p_action, p_target_table, p_target_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- =============================================================================
-- Proteções de escrita em profiles
-- Usuários autenticados podem editar o próprio nome/avatar. Mudanças de papel,
-- status e escola exigem papéis específicos e são auditadas.
-- Funções SECURITY DEFINER confiáveis rodam como o dono (não 'authenticated')
-- e por isso passam pelas regras abaixo — elas fazem a própria checagem.
-- =============================================================================
-- SECURITY INVOKER de propósito: current_user precisa refletir quem executa.
create function private.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_is_client boolean := current_user in ('authenticated', 'anon');
  v_role public.user_role := private.my_role();
begin
  if new.id <> old.id or new.school_id <> old.school_id then
    raise exception 'profile id and school cannot change' using errcode = '42501';
  end if;

  if v_is_client then
    if new.role <> old.role then
      if v_role is distinct from 'admin' and not (v_role = 'director' and new.role <> 'admin' and old.role <> 'admin') then
        raise exception 'not allowed to change role' using errcode = '42501';
      end if;
    end if;

    if new.status <> old.status then
      if not private.has_role('admin', 'director', 'coordinator', 'secretary') or new.id = auth.uid() then
        raise exception 'not allowed to change status' using errcode = '42501';
      end if;
      -- A ativação de menor sem consentimento é bloqueada: só o fluxo de consentimento ativa.
      if old.status = 'pending_consent' and new.status = 'active' then
        raise exception 'activation requires guardian consent' using errcode = '42501';
      end if;
    end if;

    if new.deleted_at is distinct from old.deleted_at and not private.has_role('admin', 'director') then
      raise exception 'not allowed to delete profile' using errcode = '42501';
    end if;
  end if;

  if new.role <> old.role then
    perform private.write_audit(new.school_id, 'profile.role_changed', 'profiles', new.id,
      jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  if new.status <> old.status then
    perform private.write_audit(new.school_id, 'profile.status_changed', 'profiles', new.id,
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;

  return new;
end;
$$;

create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function private.guard_profile_update();

-- =============================================================================
-- RPCs públicas
-- =============================================================================

-- Pré-visualização do convite (apenas servidor, com service_role).
create function public.get_invitation_preview(p_token_hash text)
returns table (
  invitation_id uuid,
  school_name text,
  role public.user_role,
  display_name text,
  email text,
  phone text,
  is_minor boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, s.name, i.role, i.display_name, i.email, i.phone, private.is_minor(i.birth_date)
  from public.invitations i
  join public.schools s on s.id = i.school_id
  where i.token_hash = p_token_hash
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
    and s.deleted_at is null;
$$;

-- Aceite do convite: cria o perfil e vínculos de forma atômica.
-- Chamado pelo servidor logo após criar o usuário em auth.users.
create function public.accept_invitation(
  p_token_hash text,
  p_user_id uuid,
  p_accept_terms boolean,
  p_policy_version text
)
returns table (profile_id uuid, status public.profile_status)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations%rowtype;
  v_status public.profile_status;
begin
  if not coalesce(p_accept_terms, false) then
    raise exception 'terms must be accepted' using errcode = '22023';
  end if;

  select * into v_inv
  from public.invitations
  where token_hash = p_token_hash
  for update;

  if not found or v_inv.accepted_at is not null or v_inv.revoked_at is not null or v_inv.expires_at <= now() then
    raise exception 'invitation is invalid or expired' using errcode = 'P0002';
  end if;

  -- Se o convite fixou um contato, a conta criada precisa usar exatamente esse contato.
  -- (auth.users guarda telefone sem o "+".)
  if v_inv.email is not null and not exists (
    select 1 from auth.users u where u.id = p_user_id and lower(u.email) = v_inv.email
  ) then
    raise exception 'contact does not match invitation' using errcode = '22023';
  end if;
  if v_inv.phone is not null and not exists (
    select 1 from auth.users u where u.id = p_user_id and ltrim(u.phone, '+') = ltrim(v_inv.phone, '+')
  ) then
    raise exception 'contact does not match invitation' using errcode = '22023';
  end if;

  v_status := case
    when v_inv.role = 'student' and private.is_minor(v_inv.birth_date) then 'pending_consent'
    else 'active'
  end::public.profile_status;

  insert into public.profiles (id, school_id, role, display_name, status)
  values (p_user_id, v_inv.school_id, v_inv.role, btrim(v_inv.display_name), v_status);

  if v_inv.role = 'student' then
    insert into public.profile_private (profile_id, school_id, birth_date)
    values (p_user_id, v_inv.school_id, v_inv.birth_date);

    -- Aluno maior de idade consente por si mesmo ao aceitar os termos.
    if v_status = 'active' then
      insert into public.consents (school_id, student_id, granted_by, type, policy_version)
      values (v_inv.school_id, p_user_id, p_user_id, 'platform_use', p_policy_version);
    end if;
  end if;

  if v_inv.role = 'guardian' then
    insert into public.guardians_students (school_id, guardian_id, student_id)
    values (v_inv.school_id, p_user_id, v_inv.student_id);
  end if;

  update public.invitations
  set accepted_at = now(), accepted_by = p_user_id
  where id = v_inv.id;

  insert into public.audit_logs (school_id, actor_id, action, target_table, target_id, metadata)
  values (v_inv.school_id, p_user_id, 'invitation.accepted', 'invitations', v_inv.id,
    jsonb_build_object('role', v_inv.role, 'status', v_status));

  return query select p_user_id, v_status;
end;
$$;

-- Revogar convite pendente.
create function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations%rowtype;
begin
  select * into v_inv from public.invitations where id = p_invitation_id for update;

  if not found
     or v_inv.school_id is distinct from private.my_school_id()
     or not private.can_invite(v_inv.role) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if v_inv.accepted_at is not null or v_inv.revoked_at is not null then
    raise exception 'invitation is no longer pending' using errcode = '22023';
  end if;

  update public.invitations set revoked_at = now() where id = v_inv.id;
  perform private.write_audit(v_inv.school_id, 'invitation.revoked', 'invitations', v_inv.id,
    jsonb_build_object('role', v_inv.role));
end;
$$;

-- Conceder consentimento: responsável do aluno, ou o próprio aluno maior de idade.
create function public.grant_consent(
  p_student_id uuid,
  p_type public.consent_type,
  p_policy_version text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.profiles%rowtype;
  v_birth date;
  v_caller_ok boolean;
  v_consent_id uuid;
begin
  select * into v_student
  from public.profiles
  where id = p_student_id and role = 'student' and deleted_at is null
  for update;

  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select birth_date into v_birth from public.profile_private where profile_id = p_student_id;

  v_caller_ok :=
    private.is_guardian_of(p_student_id)
    or (auth.uid() = p_student_id and not private.is_minor(v_birth) and v_student.status = 'active');

  if not v_caller_ok then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select id into v_consent_id
  from public.consents
  where student_id = p_student_id and type = p_type and revoked_at is null;

  if v_consent_id is null then
    insert into public.consents (school_id, student_id, granted_by, type, policy_version)
    values (v_student.school_id, p_student_id, auth.uid(), p_type, p_policy_version)
    returning id into v_consent_id;

    perform private.write_audit(v_student.school_id, 'consent.granted', 'consents', v_consent_id,
      jsonb_build_object('type', p_type, 'student_id', p_student_id, 'policy_version', p_policy_version));
  end if;

  if p_type = 'platform_use' and v_student.status = 'pending_consent' then
    update public.profiles set status = 'active' where id = p_student_id;
  end if;

  return v_consent_id;
end;
$$;

-- Revogar consentimento. Revogar o uso da plataforma de um menor volta o aluno
-- para "aguardando consentimento".
create function public.revoke_consent(p_consent_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consent public.consents%rowtype;
  v_birth date;
begin
  select * into v_consent from public.consents where id = p_consent_id for update;

  if not found
     or v_consent.revoked_at is not null
     or not (private.is_guardian_of(v_consent.student_id) or v_consent.granted_by = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  update public.consents set revoked_at = now() where id = v_consent.id;

  select birth_date into v_birth from public.profile_private where profile_id = v_consent.student_id;

  if v_consent.type = 'platform_use' and private.is_minor(v_birth) then
    update public.profiles set status = 'pending_consent'
    where id = v_consent.student_id and status = 'active';
  end if;

  perform private.write_audit(v_consent.school_id, 'consent.revoked', 'consents', v_consent.id,
    jsonb_build_object('type', v_consent.type, 'student_id', v_consent.student_id));
end;
$$;

-- Registro de auditoria disparado pela aplicação (ex.: leitura de dado sensível).
-- O ator e a escola são sempre os do usuário atual.
create function public.log_audit(
  p_action text,
  p_target_table text default null,
  p_target_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.my_role() is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  perform private.write_audit(private.my_school_id(), p_action, p_target_table, p_target_id, p_metadata);
end;
$$;

-- Auditoria de convites criados.
create function private.audit_invitation_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.write_audit(new.school_id, 'invitation.created', 'invitations', new.id,
    jsonb_build_object('role', new.role));
  return new;
end;
$$;

create trigger invitations_audit_insert
  after insert on public.invitations
  for each row execute function private.audit_invitation_created();

-- =============================================================================
-- Privilégios (explícitos, independentes dos defaults do projeto)
-- =============================================================================
revoke all on public.schools, public.profiles, public.profile_private, public.guardians_students,
  public.invitations, public.consents, public.audit_logs
  from anon, authenticated;

grant select on public.schools, public.profiles, public.profile_private, public.guardians_students,
  public.invitations, public.consents, public.audit_logs
  to authenticated;

grant update (name, settings) on public.schools to authenticated;
grant update (display_name, avatar_url, role, status, deleted_at) on public.profiles to authenticated;
grant insert (school_id, role, display_name, email, phone, birth_date, student_id, token_hash, expires_at, created_by)
  on public.invitations to authenticated;

grant all on public.schools, public.profiles, public.profile_private, public.guardians_students,
  public.invitations, public.consents, public.audit_logs
  to service_role;
-- Mesmo o servidor não altera nem apaga auditoria.
revoke update, delete, truncate on public.audit_logs from service_role;

revoke all on function public.get_invitation_preview(text) from public, anon, authenticated;
revoke all on function public.accept_invitation(text, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.get_invitation_preview(text) to service_role;
grant execute on function public.accept_invitation(text, uuid, boolean, text) to service_role;

revoke all on function public.revoke_invitation(uuid) from public, anon;
revoke all on function public.grant_consent(uuid, public.consent_type, text) from public, anon;
revoke all on function public.revoke_consent(uuid) from public, anon;
revoke all on function public.log_audit(text, text, uuid, jsonb) from public, anon;
grant execute on function public.revoke_invitation(uuid) to authenticated;
grant execute on function public.grant_consent(uuid, public.consent_type, text) to authenticated;
grant execute on function public.revoke_consent(uuid) to authenticated;
grant execute on function public.log_audit(text, text, uuid, jsonb) to authenticated;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.guardians_students enable row level security;
alter table public.invitations enable row level security;
alter table public.consents enable row level security;
alter table public.audit_logs enable row level security;

-- schools ---------------------------------------------------------------------
create policy schools_select_own on public.schools
  for select to authenticated
  using (id = (select private.my_school_id()) and deleted_at is null);

create policy schools_update_leadership on public.schools
  for update to authenticated
  using (id = (select private.my_school_id()) and (select private.has_role('admin', 'director')))
  with check (id = (select private.my_school_id()));

-- profiles --------------------------------------------------------------------
-- Próprio perfil: sempre visível (inclusive pendente de consentimento).
-- Equipe: vê todos da escola. Aluno: vê alunos e equipe (não responsáveis).
-- Responsável: vê a equipe e os próprios filhos.
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (
      school_id = (select private.my_school_id())
      and deleted_at is null
      and (
        (select private.is_staff())
        or ((select private.has_role('student')) and role <> 'guardian')
        or ((select private.has_role('guardian')) and ((role <> 'student' and role <> 'guardian') or private.is_guardian_of(id)))
      )
    )
  );

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and deleted_at is null)
  with check (id = (select auth.uid()));

create policy profiles_update_management on public.profiles
  for update to authenticated
  using (
    school_id = (select private.my_school_id())
    and (select private.has_role('admin', 'director', 'coordinator', 'secretary'))
  )
  with check (school_id = (select private.my_school_id()));

-- profile_private -------------------------------------------------------------
create policy profile_private_select on public.profile_private
  for select to authenticated
  using (
    profile_id = (select auth.uid())
    or (
      school_id = (select private.my_school_id())
      and ((select private.has_role('coordinator', 'director', 'secretary', 'admin'))
           or private.is_guardian_of(profile_id))
    )
  );

-- guardians_students ----------------------------------------------------------
create policy guardians_students_select on public.guardians_students
  for select to authenticated
  using (
    guardian_id = (select auth.uid())
    or student_id = (select auth.uid())
    or (school_id = (select private.my_school_id()) and (select private.is_staff()))
  );

-- invitations -----------------------------------------------------------------
create policy invitations_select_managers on public.invitations
  for select to authenticated
  using (
    school_id = (select private.my_school_id())
    and (select private.has_role('admin', 'director', 'coordinator', 'secretary'))
  );

create policy invitations_insert_managers on public.invitations
  for insert to authenticated
  with check (
    school_id = (select private.my_school_id())
    and created_by = (select auth.uid())
    and private.can_invite(role)
    and expires_at <= now() + interval '30 days'
    and (student_id is null or exists (
      select 1 from public.profiles p where p.id = student_id and p.role = 'student'
    ))
  );

-- consents --------------------------------------------------------------------
create policy consents_select on public.consents
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or granted_by = (select auth.uid())
    or private.is_guardian_of(student_id)
    or (
      school_id = (select private.my_school_id())
      and (select private.has_role('coordinator', 'director', 'secretary', 'admin'))
    )
  );

-- audit_logs ------------------------------------------------------------------
create policy audit_logs_select_leadership on public.audit_logs
  for select to authenticated
  using (
    school_id = (select private.my_school_id())
    and (select private.has_role('director', 'admin'))
  );

-- =============================================================================
-- Funções auxiliares: ninguém além de autenticados/servidor executa.
-- =============================================================================
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;
