-- =============================================================================
-- Testes de RLS / permissões — Etapa 0 (Fundação)
--
-- Roda dentro de uma transação e desfaz tudo no final (ROLLBACK).
-- Funciona tanto no Supabase local quanto no Postgres "puro" com o stub.
-- Cada asserção que falha interrompe o script (ON_ERROR_STOP).
-- =============================================================================
\set ON_ERROR_STOP on
begin;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to authenticated;

-- Autentica como um usuário (claims JWT) — o SET ROLE é feito fora, no script.
create function tests.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
grant execute on function tests.login(uuid) to authenticated;

-- IDs fixos para legibilidade.
-- Escola A: a1..; Escola B: b1..
create temporary table ids (k text primary key, v uuid) on commit drop;
insert into ids values
  ('school_a', '00000000-0000-0000-0000-00000000000a'),
  ('school_b', '00000000-0000-0000-0000-00000000000b'),
  ('admin_a',   '00000000-0000-0000-0000-0000000000a1'),
  ('teacher_a', '00000000-0000-0000-0000-0000000000a2'),
  ('student_a', '00000000-0000-0000-0000-0000000000a3'), -- menor, ativo (consentido)
  ('guardian_a','00000000-0000-0000-0000-0000000000a4'),
  ('student_a2','00000000-0000-0000-0000-0000000000a5'), -- menor, pendente
  ('secretary_a','00000000-0000-0000-0000-0000000000a6'),
  ('director_a','00000000-0000-0000-0000-0000000000a7'),
  ('admin_b',   '00000000-0000-0000-0000-0000000000b1'),
  ('student_b', '00000000-0000-0000-0000-0000000000b2');
grant select on ids to authenticated;

create function tests.id(p_key text) returns uuid language sql stable as $$
  select v from ids where k = p_key;
$$;
grant execute on function tests.id(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Dados (como superusuário, sem RLS)
-- -----------------------------------------------------------------------------
insert into public.schools (id, name, slug) values
  (tests.id('school_a'), 'Escola A', 'escola-a'),
  (tests.id('school_b'), 'Escola B', 'escola-b');

insert into auth.users (id, email)
select v, k || '@teste.local' from ids where k not like 'school_%';

insert into public.profiles (id, school_id, role, display_name, status) values
  (tests.id('admin_a'),     tests.id('school_a'), 'admin',     'Admin A',      'active'),
  (tests.id('teacher_a'),   tests.id('school_a'), 'teacher',   'Prof. A',      'active'),
  (tests.id('student_a'),   tests.id('school_a'), 'student',   'Aluno A',      'active'),
  (tests.id('guardian_a'),  tests.id('school_a'), 'guardian',  'Resp. A',      'active'),
  (tests.id('student_a2'),  tests.id('school_a'), 'student',   'Aluno A2',     'pending_consent'),
  (tests.id('secretary_a'), tests.id('school_a'), 'secretary', 'Secretaria A', 'active'),
  (tests.id('director_a'),  tests.id('school_a'), 'director',  'Diretora A',   'active'),
  (tests.id('admin_b'),     tests.id('school_b'), 'admin',     'Admin B',      'active'),
  (tests.id('student_b'),   tests.id('school_b'), 'student',   'Aluno B',      'active');

insert into public.profile_private (profile_id, school_id, birth_date) values
  (tests.id('student_a'),  tests.id('school_a'), current_date - interval '16 years'),
  (tests.id('student_a2'), tests.id('school_a'), current_date - interval '15 years'),
  (tests.id('student_b'),  tests.id('school_b'), current_date - interval '17 years');

insert into public.guardians_students (school_id, guardian_id, student_id) values
  (tests.id('school_a'), tests.id('guardian_a'), tests.id('student_a')),
  (tests.id('school_a'), tests.id('guardian_a'), tests.id('student_a2'));

insert into public.consents (school_id, student_id, granted_by, type, policy_version) values
  (tests.id('school_a'), tests.id('student_a'), tests.id('guardian_a'), 'platform_use', 'v1');

-- Vínculo entre escolas deve ser impossível (FK composta).
do $$
begin
  begin
    insert into public.guardians_students (school_id, guardian_id, student_id)
    values (tests.id('school_a'), tests.id('guardian_a'), tests.id('student_b'));
    raise exception 'FALHA: vínculo responsável↔aluno entre escolas foi aceito';
  exception when foreign_key_violation then null;
  end;
end $$;

-- Vínculo com papel errado deve ser bloqueado.
do $$
begin
  begin
    insert into public.guardians_students (school_id, guardian_id, student_id)
    values (tests.id('school_a'), tests.id('teacher_a'), tests.id('student_a'));
    raise exception 'FALHA: professor vinculado como responsável';
  exception when check_violation then null;
  end;
end $$;

-- =============================================================================
-- 1. Isolamento entre escolas
-- =============================================================================
select tests.login(tests.id('admin_b'));
set local role authenticated;

do $$
begin
  assert (select count(*) from public.schools) = 1, 'admin B deve ver só a própria escola';
  assert (select id from public.schools) = tests.id('school_b'), 'admin B vê a escola errada';
  assert not exists (select 1 from public.profiles where school_id = tests.id('school_a')),
    'admin B não pode ver perfis da escola A';
  assert not exists (select 1 from public.profile_private where school_id = tests.id('school_a')),
    'admin B não pode ver dados privados da escola A';
  assert not exists (select 1 from public.consents where school_id = tests.id('school_a')),
    'admin B não pode ver consentimentos da escola A';
  assert not exists (select 1 from public.audit_logs where school_id = tests.id('school_a')),
    'admin B não pode ver auditoria da escola A';
end $$;

-- Admin B não consegue criar convite para a escola A.
do $$
begin
  begin
    insert into public.invitations (school_id, role, display_name, token_hash, expires_at, created_by)
    values (tests.id('school_a'), 'teacher', 'Intruso', repeat('a', 64), now() + interval '1 day', tests.id('admin_b'));
    raise exception 'FALHA: convite criado em outra escola';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Admin B não altera perfis da escola A (0 linhas afetadas).
do $$
declare n int;
begin
  update public.profiles set display_name = 'hack' where id = tests.id('teacher_a');
  get diagnostics n = row_count;
  assert n = 0, 'admin B alterou perfil da escola A';
end $$;

reset role;

-- =============================================================================
-- 2. Visibilidade por papel dentro da escola
-- =============================================================================
-- Aluno: vê alunos e equipe, não vê responsáveis; não vê dados privados de colegas.
select tests.login(tests.id('student_a'));
set local role authenticated;
do $$
begin
  assert exists (select 1 from public.profiles where id = tests.id('teacher_a')), 'aluno deve ver professor';
  assert exists (select 1 from public.profiles where id = tests.id('student_a2')), 'aluno deve ver colega';
  assert not exists (select 1 from public.profiles where id = tests.id('guardian_a')), 'aluno não deve ver responsáveis';
  assert (select count(*) from public.profile_private) = 1, 'aluno vê apenas os próprios dados privados';
  assert not exists (select 1 from public.invitations), 'aluno não vê convites';
  assert not exists (select 1 from public.audit_logs), 'aluno não vê auditoria';
end $$;
reset role;

-- Professor: vê todos os perfis da escola, mas não a data de nascimento dos alunos.
select tests.login(tests.id('teacher_a'));
set local role authenticated;
do $$
begin
  assert (select count(*) from public.profiles) = 7, 'professor deve ver os 7 perfis da escola A';
  assert (select count(*) from public.profile_private) = 0, 'professor não vê dados privados';
  assert not exists (select 1 from public.invitations), 'professor não vê convites';
end $$;
-- Professor não pode convidar ninguém.
do $$
begin
  begin
    insert into public.invitations (school_id, role, display_name, birth_date, token_hash, expires_at, created_by)
    values (tests.id('school_a'), 'student', 'Novo', '2010-01-01', repeat('b', 64), now() + interval '1 day', tests.id('teacher_a'));
    raise exception 'FALHA: professor criou convite';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Responsável: vê a equipe e os próprios filhos; não vê outros alunos nem responsáveis.
select tests.login(tests.id('guardian_a'));
set local role authenticated;
do $$
begin
  assert exists (select 1 from public.profiles where id = tests.id('student_a')), 'responsável vê o filho';
  assert exists (select 1 from public.profiles where id = tests.id('teacher_a')), 'responsável vê professor';
  assert (select count(*) from public.profile_private) = 2, 'responsável vê dados privados dos filhos';
  assert (select count(*) from public.consents) = 1, 'responsável vê consentimentos dos filhos';
end $$;
reset role;

-- Aluno pendente de consentimento: só vê o próprio perfil e a escola.
select tests.login(tests.id('student_a2'));
set local role authenticated;
do $$
begin
  assert (select count(*) from public.profiles) = 1, 'aluno pendente só vê o próprio perfil';
  assert (select count(*) from public.schools) = 1, 'aluno pendente vê o nome da escola';
end $$;
reset role;

-- =============================================================================
-- 3. Escrita em perfis
-- =============================================================================
select tests.login(tests.id('student_a'));
set local role authenticated;
-- Pode mudar o próprio nome.
do $$
declare n int;
begin
  update public.profiles set display_name = 'Aluno A (editado)' where id = tests.id('student_a');
  get diagnostics n = row_count;
  assert n = 1, 'aluno deve poder editar o próprio nome';
end $$;
-- Não pode se promover.
do $$
begin
  begin
    update public.profiles set role = 'admin' where id = tests.id('student_a');
    raise exception 'FALHA: aluno mudou o próprio papel';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Não edita colegas.
do $$
declare n int;
begin
  update public.profiles set display_name = 'x' where id = tests.id('student_a2');
  get diagnostics n = row_count;
  assert n = 0, 'aluno editou perfil de colega';
end $$;
reset role;

-- Secretaria não pode ativar aluno sem consentimento, nem alterar papéis.
select tests.login(tests.id('secretary_a'));
set local role authenticated;
do $$
begin
  begin
    update public.profiles set status = 'active' where id = tests.id('student_a2');
    raise exception 'FALHA: secretaria ativou menor sem consentimento';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.profiles set role = 'teacher' where id = tests.id('student_a');
    raise exception 'FALHA: secretaria alterou papel';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Diretora não pode promover ninguém a admin.
select tests.login(tests.id('director_a'));
set local role authenticated;
do $$
begin
  begin
    update public.profiles set role = 'admin' where id = tests.id('teacher_a');
    raise exception 'FALHA: diretora promoveu a admin';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Admin pode mudar papel — e isso gera auditoria.
select tests.login(tests.id('admin_a'));
set local role authenticated;
update public.profiles set role = 'coordinator' where id = tests.id('teacher_a');
do $$
begin
  assert exists (
    select 1 from public.audit_logs
    where action = 'profile.role_changed' and target_id = tests.id('teacher_a')
  ), 'mudança de papel deve ser auditada';
end $$;
-- Ninguém apaga ou altera auditoria.
do $$
begin
  begin
    delete from public.audit_logs;
    raise exception 'FALHA: auditoria apagada';
  exception when insufficient_privilege then null;
  end;
end $$;
update public.profiles set role = 'teacher' where id = tests.id('teacher_a');
reset role;

-- =============================================================================
-- 4. Convites
-- =============================================================================
select tests.login(tests.id('secretary_a'));
set local role authenticated;
-- Secretaria pode convidar aluno.
insert into public.invitations (school_id, role, display_name, birth_date, token_hash, expires_at, created_by)
values (tests.id('school_a'), 'student', 'Aluno Novo', current_date - interval '15 years',
        repeat('c', 64), now() + interval '7 days', tests.id('secretary_a'));
-- ...mas não diretor, nem convite com validade longa demais.
do $$
begin
  begin
    insert into public.invitations (school_id, role, display_name, token_hash, expires_at, created_by)
    values (tests.id('school_a'), 'director', 'Chefe', repeat('d', 64), now() + interval '1 day', tests.id('secretary_a'));
    raise exception 'FALHA: secretaria convidou diretor';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.invitations (school_id, role, display_name, token_hash, expires_at, created_by)
    values (tests.id('school_a'), 'teacher', 'Prof', repeat('e', 64), now() + interval '90 days', tests.id('secretary_a'));
    raise exception 'FALHA: convite com validade > 30 dias';
  exception when insufficient_privilege then null;
  end;
  -- Não pode marcar convite como aceito diretamente (sem privilégio na coluna).
  begin
    update public.invitations set accepted_at = now();
    raise exception 'FALHA: convite alterado diretamente';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Convidado (authenticated) não pode chamar o aceite: só o servidor.
do $$
begin
  begin
    perform public.accept_invitation(repeat('c', 64), tests.id('teacher_a'), true, 'v1');
    raise exception 'FALHA: cliente chamou accept_invitation';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Aceite (como servidor/service_role): aluno menor nasce pendente.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'novo@teste.local');
set local role service_role;
do $$
declare v_status public.profile_status;
begin
  select status into v_status
  from public.accept_invitation(repeat('c', 64), '00000000-0000-0000-0000-0000000000c1', true, 'v1');
  assert v_status = 'pending_consent', 'aluno menor deve nascer pendente de consentimento';

  -- Convite não pode ser reutilizado.
  begin
    perform public.accept_invitation(repeat('c', 64), '00000000-0000-0000-0000-0000000000c1', true, 'v1');
    raise exception 'FALHA: convite reutilizado';
  exception when no_data_found then null;
  end;
end $$;
reset role;

-- Convite com e-mail fixo exige o mesmo e-mail.
insert into public.invitations (school_id, role, display_name, email, token_hash, expires_at, created_by)
values (tests.id('school_a'), 'teacher', 'Prof. Fixo', 'fixo@teste.local', repeat('f', 64), now() + interval '1 day', tests.id('admin_a'));
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c2', 'outro@teste.local');
set local role service_role;
do $$
begin
  begin
    perform public.accept_invitation(repeat('f', 64), '00000000-0000-0000-0000-0000000000c2', true, 'v1');
    raise exception 'FALHA: aceite com e-mail diferente do convite';
  exception when invalid_parameter_value then null;
  end;
end $$;
reset role;

-- =============================================================================
-- 5. Consentimento
-- =============================================================================
-- Professor não pode consentir por um aluno.
select tests.login(tests.id('teacher_a'));
set local role authenticated;
do $$
begin
  begin
    perform public.grant_consent(tests.id('student_a2'), 'platform_use', 'v1');
    raise exception 'FALHA: professor consentiu por aluno';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Menor não pode consentir por si mesmo.
select tests.login(tests.id('student_a'));
set local role authenticated;
do $$
begin
  begin
    perform public.grant_consent(tests.id('student_a'), 'ai_features', 'v1');
    raise exception 'FALHA: menor consentiu por si';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Responsável consente → aluno pendente fica ativo, com auditoria.
select tests.login(tests.id('guardian_a'));
set local role authenticated;
select public.grant_consent(tests.id('student_a2'), 'platform_use', 'v1');
do $$
begin
  assert (select status from public.profiles where id = tests.id('student_a2')) = 'active',
    'consentimento deve ativar o aluno';
end $$;
-- Revogar volta o menor para pendente.
select public.revoke_consent((select id from public.consents where student_id = tests.id('student_a2') and revoked_at is null));
do $$
begin
  assert (select status from public.profiles where id = tests.id('student_a2')) = 'pending_consent',
    'revogação deve voltar o aluno para pendente';
end $$;
reset role;

do $$
begin
  assert (select count(*) from public.audit_logs where action in ('consent.granted', 'consent.revoked')
          and target_table = 'consents') = 2, 'consentimento concedido/revogado deve ser auditado';
end $$;

-- Responsável de outra escola não consegue consentir.
select tests.login(tests.id('admin_b'));
set local role authenticated;
do $$
begin
  begin
    perform public.grant_consent(tests.id('student_a2'), 'platform_use', 'v1');
    raise exception 'FALHA: usuário de outra escola consentiu';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- =============================================================================
-- 6. Anônimo não lê nada
-- =============================================================================
set local role anon;
do $$
begin
  begin
    perform 1 from public.profiles limit 1;
    raise exception 'FALHA: anônimo leu perfis';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

\echo '✔ Todos os testes de RLS da Etapa 0 passaram.'
rollback;
