#!/usr/bin/env node
/**
 * Primeiro acesso: cria a escola e o primeiro administrador.
 * Uso (com o Supabase rodando e o .env.local preenchido):
 *
 *   SCHOOL_NAME="Colégio Exemplo" SCHOOL_SLUG=colegio-exemplo \
 *   ADMIN_NAME="Maria Souza" ADMIN_EMAIL=admin@exemplo.com ADMIN_PASSWORD='troque1234' \
 *   npm run bootstrap
 *
 * Usa a service_role key — rode apenas na sua máquina ou no servidor, nunca no navegador.
 */
import { createClient } from "@supabase/supabase-js";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Variável obrigatória ausente: ${name}`);
    process.exit(1);
  }
  return value;
}

const url = required("NEXT_PUBLIC_SUPABASE_URL");
const serviceKey = required("SUPABASE_SERVICE_ROLE_KEY");
const schoolName = required("SCHOOL_NAME");
const schoolSlug = required("SCHOOL_SLUG");
const adminName = required("ADMIN_NAME");
const adminEmail = required("ADMIN_EMAIL").toLowerCase();
const adminPassword = required("ADMIN_PASSWORD");

if (adminPassword.length < 8 || !/[A-Za-z]/.test(adminPassword) || !/\d/.test(adminPassword)) {
  console.error("ADMIN_PASSWORD precisa ter 8+ caracteres, com letras e números.");
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: school, error: schoolError } = await admin
  .from("schools")
  .insert({ name: schoolName, slug: schoolSlug })
  .select("id")
  .single();
if (schoolError) {
  console.error("Não foi possível criar a escola:", schoolError.message);
  process.exit(1);
}

const { data: created, error: userError } = await admin.auth.admin.createUser({
  email: adminEmail,
  password: adminPassword,
  email_confirm: true,
});
if (userError || !created.user) {
  console.error("Não foi possível criar o usuário:", userError?.message);
  await admin.from("schools").delete().eq("id", school.id);
  process.exit(1);
}

const { error: profileError } = await admin.from("profiles").insert({
  id: created.user.id,
  school_id: school.id,
  role: "admin",
  display_name: adminName,
  status: "active",
});
if (profileError) {
  console.error("Não foi possível criar o perfil:", profileError.message);
  await admin.auth.admin.deleteUser(created.user.id);
  await admin.from("schools").delete().eq("id", school.id);
  process.exit(1);
}

console.log(`✔ Escola "${schoolName}" criada. Entre com ${adminEmail}.`);
