-- =====================================================================
-- חדר מל"א — Supabase schema
-- Run once in Supabase SQL Editor (Dashboard -> SQL -> New query).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Roles ----------
do $$ begin
  create type app_role as enum ('manager', 'staff', 'viewer');
exception when duplicate_object then null; end $$;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role app_role not null default 'viewer',
  staff_id uuid,
  created_at timestamptz not null default now()
);

-- New auth user -> profile (viewer by default; manager promotes)
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce((new.raw_user_meta_data->>'role')::app_role, 'viewer'))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create or replace function my_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function is_member() returns boolean
language sql stable as $$ select my_role() is not null $$;
create or replace function is_editor() returns boolean
language sql stable as $$ select my_role() in ('manager','staff') $$;
create or replace function is_manager() returns boolean
language sql stable as $$ select my_role() = 'manager' $$;

-- ---------- Core data ----------
create table if not exists staff (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  role_title text,
  phone text,
  is_lead boolean not null default false,
  mila_hours numeric(4,1) not null default 0,
  individual_hours numeric(4,1) not null default 0,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table profiles drop constraint if exists profiles_staff_fk;
alter table profiles add constraint profiles_staff_fk foreign key (staff_id) references staff(id) on delete set null;

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  class text not null,
  status text not null default 'active' check (status in ('active','woodwork_only','inactive')),
  schedule_type text not null default 'regular' check (schedule_type in ('regular','personal')),
  schedule_note text,
  personal_goal text,
  note text,
  questionnaire_done boolean not null default false,
  code_hash text unique,             -- HMAC of the student's personal code (never the code itself)
  created_at timestamptz not null default now()
);
create index if not exists students_class_idx on students(class);

-- Regular class timetable (what each class learns, used for "by hour" + "replaces")
create table if not exists timetable (
  id uuid primary key default gen_random_uuid(),
  class text not null,
  day smallint not null check (day between 1 and 6),
  hour smallint not null check (hour between 0 and 9),
  subject text not null,
  teacher text,
  room text,
  unique (class, day, hour)
);

-- Lessons in the Mila room
create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  day smallint not null check (day between 1 and 6),
  hour smallint not null check (hour between 0 and 9),
  class text,
  subject text not null,
  teacher_id uuid references staff(id) on delete set null,
  co_teacher_id uuid references staff(id) on delete set null,
  replaces text,
  room text default 'חדר מל"א',
  status text not null default 'active',
  note text,
  created_at timestamptz not null default now()
);
alter table lessons add column if not exists from_room text;     -- where the group leaves from
alter table lessons add column if not exists needs_check boolean not null default false;
alter table lessons drop constraint if exists lessons_status_check;
alter table lessons add constraint lessons_status_check check (status in ('active','attention','released','cancelled'));
create index if not exists lessons_slot_idx on lessons(day, hour);

create table if not exists lesson_students (
  lesson_id uuid references lessons(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  primary key (lesson_id, student_id)
);

-- One-time cancellation of a lesson on a specific date
create table if not exists lesson_exceptions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  date date not null,
  kind text not null default 'cancelled' check (kind in ('cancelled','moved')),
  note text,
  unique (lesson_id, date)
);

-- Hidden time slots (hide without deleting)
create table if not exists slot_off (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('teacher','class','student')),
  ref text not null,
  day smallint not null,
  hour smallint not null,
  unique (scope, ref, day, hour)
);

-- Lesson log (did it happen?)
create table if not exists lesson_log (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  date date not null,
  happened boolean not null,
  reason text,
  summary text check (char_length(summary) <= 4000),
  author_id uuid references auth.users(id) default auth.uid(),
  author_name text,
  created_at timestamptz not null default now(),
  unique (lesson_id, date)
);

-- Per-student tracking log
create table if not exists track (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  date date not null default current_date,
  type text not null default 'שיחה',
  staff_name text,
  title text not null,
  notes text,
  next_step text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists track_student_idx on track(student_id, date desc);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  owner text,
  due date,
  status text not null default 'open' check (status in ('open','in_progress','done')),
  category text not null default 'general' check (category in ('general','purchases','design')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists platforms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  url text not null check (url ~* '^https?://'),
  grades text,
  subject text,
  description text
);

create table if not exists materials (
  id uuid primary key default gen_random_uuid(),
  grade text not null,
  subject text not null,
  title text not null,
  kind text not null check (kind in ('file','link')),
  url text check (url is null or url ~* '^https?://'),
  file_path text,
  mime text,
  size bigint,
  uploaded_by text,
  created_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  kind text not null default 'link' check (kind in ('link','doc','sheet','slides','pdf','text')),
  url text check (url is null or url ~* '^https?://'),
  file_path text,
  description text,
  body text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists albums (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort int not null default 0
);
insert into albums (name, sort) values ('פעילויות',1),('נגרות',2),('עיצוב החדר',3),('אירועים',4)
  on conflict do nothing;

create table if not exists media (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references albums(id) on delete set null,
  type text not null check (type in ('image','video')),
  file_path text not null,
  caption text,
  taken_on date,
  created_at timestamptz not null default now()
);

create table if not exists settings (
  key text primary key,
  value jsonb not null
);

-- Change history (written by trigger)
create table if not exists audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  tbl text not null,
  op text not null,
  row_id text,
  old_row jsonb,
  new_row jsonb
);

create or replace function audit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (tbl, op, row_id, old_row, new_row)
  values (tg_table_name, tg_op,
          coalesce((case when tg_op='DELETE' then old.id else new.id end)::text, null),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$ declare t text; begin
  foreach t in array array['staff','students','timetable','lessons','lesson_exceptions','slot_off',
                           'lesson_log','track','tasks','platforms','materials','documents','media'] loop
    execute format('drop trigger if exists audit_%1$s on %1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on %1$s
                    for each row execute function audit()', t);
  end loop;
end $$;

-- Login attempts for student-code rate limiting
create table if not exists login_attempts (
  id bigserial primary key,
  ip text not null,
  at timestamptz not null default now(),
  ok boolean not null
);
create index if not exists login_attempts_ip_idx on login_attempts(ip, at desc);

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table login_attempts enable row level security;   -- service role only
alter table audit_log enable row level security;
alter table settings enable row level security;

drop policy if exists p_self on profiles;
create policy p_self on profiles for select using (id = auth.uid() or is_manager());
drop policy if exists p_mgr on profiles;
create policy p_mgr on profiles for update using (is_manager()) with check (is_manager());

drop policy if exists audit_read on audit_log;
create policy audit_read on audit_log for select using (is_manager());

drop policy if exists settings_read on settings;
create policy settings_read on settings for select using (is_member());
drop policy if exists settings_write on settings;
create policy settings_write on settings for all using (is_manager()) with check (is_manager());

-- Read for every member. Write: editors (staff+manager) for day-to-day tables,
-- managers only for structural tables. Delete: managers only.
do $$ declare t text; begin
  foreach t in array array['staff','students','timetable','lessons','lesson_students','lesson_exceptions',
                           'slot_off','lesson_log','track','tasks','platforms','materials','documents',
                           'albums','media'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists r_%1$s on %1$s', t);
    execute format('create policy r_%1$s on %1$s for select using (is_member())', t);
    execute format('drop policy if exists d_%1$s on %1$s', t);
    execute format('create policy d_%1$s on %1$s for delete using (is_manager())', t);
    execute format('drop policy if exists i_%1$s on %1$s', t);
    execute format('drop policy if exists u_%1$s on %1$s', t);
  end loop;

  foreach t in array array['lesson_log','track','tasks','materials','media'] loop
    execute format('create policy i_%1$s on %1$s for insert with check (is_editor())', t);
    execute format('create policy u_%1$s on %1$s for update using (is_editor()) with check (is_editor())', t);
  end loop;

  foreach t in array array['staff','students','timetable','lessons','lesson_students','lesson_exceptions',
                           'slot_off','platforms','documents','albums'] loop
    execute format('create policy i_%1$s on %1$s for insert with check (is_manager())', t);
    execute format('create policy u_%1$s on %1$s for update using (is_manager()) with check (is_manager())', t);
  end loop;
end $$;

-- Staff may edit a student's goal/notes but the code_hash column is hidden from clients entirely
-- (Postgres column privileges only work if the table-level grant is removed first.)
revoke select, insert, update on students from anon, authenticated;
grant select (id, name, class, status, schedule_type, schedule_note, personal_goal, note,
              questionnaire_done, created_at) on students to authenticated;
grant insert (name, class, status, schedule_type, schedule_note, personal_goal, note, questionnaire_done)
  on students to authenticated;
grant update (name, class, status, schedule_type, schedule_note, personal_goal, note, questionnaire_done)
  on students to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public) values ('files', 'files', false)
  on conflict (id) do nothing;

drop policy if exists files_read on storage.objects;
create policy files_read on storage.objects for select
  using (bucket_id = 'files' and is_member());
drop policy if exists files_write on storage.objects;
create policy files_write on storage.objects for insert
  with check (bucket_id = 'files' and is_editor());
drop policy if exists files_delete on storage.objects;
create policy files_delete on storage.objects for delete
  using (bucket_id = 'files' and is_manager());

-- ---------- Realtime ----------
do $$ begin
  alter publication supabase_realtime add table lessons, lesson_exceptions, tasks, lesson_log;
exception when others then null; end $$;

-- =====================================================================
-- After creating the first user in Authentication -> Users, make them manager:
--   update profiles set role = 'manager', full_name = 'השם שלך' where id = (select id from auth.users where email = 'you@example.com');
-- =====================================================================

-- =====================================================================
-- v3: accounts, identity linking, hardening
-- =====================================================================
alter table profiles add column if not exists must_change_password boolean not null default false;
alter table staff add column if not exists subjects text;      -- optional, free text ("שפה, לשון")

-- New auth user -> profile. Links to a staff record by exact name, or by staff_id passed at creation.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sid uuid := nullif(new.raw_user_meta_data->>'staff_id', '')::uuid;
  nm text := coalesce(new.raw_user_meta_data->>'full_name', '');
begin
  if sid is null and nm <> '' then
    select id into sid from staff where name = nm limit 1;
  end if;
  insert into profiles (id, full_name, role, staff_id, must_change_password)
  values (new.id, nm,
          coalesce((new.raw_user_meta_data->>'role')::app_role, 'staff'),
          sid,
          coalesce((new.raw_user_meta_data->>'must_change_password')::boolean, false))
  on conflict (id) do nothing;
  return new;
end $$;

create or replace function is_member() returns boolean
language sql stable set search_path = public as $$ select my_role() is not null $$;
create or replace function is_editor() returns boolean
language sql stable set search_path = public as $$ select my_role() in ('manager','staff') $$;
create or replace function is_manager() returns boolean
language sql stable set search_path = public as $$ select my_role() = 'manager' $$;

-- Trigger-only and helper functions are not part of the public API.
revoke execute on function handle_new_user() from public, anon, authenticated;
revoke execute on function audit() from public, anon, authenticated;
revoke execute on function my_role() from public, anon;
grant execute on function my_role() to authenticated;

-- Users may clear their own "must change password" flag (and nothing else on their profile).
create or replace function clear_password_flag() returns void
language sql security definer set search_path = public as $$
  update profiles set must_change_password = false where id = auth.uid()
$$;
revoke execute on function clear_password_flag() from public, anon;
grant execute on function clear_password_flag() to authenticated;

comment on table login_attempts is 'Service-role only (student code rate limiting). No client policies by design.';

-- =====================================================================
-- v4: data from the old app's full backup; admin-only edits of people
-- =====================================================================
alter table students drop constraint if exists students_status_check;
alter table students add constraint students_status_check
  check (status in ('active','candidate','review','woodwork_only','inactive'));

alter table staff add column if not exists note text;
alter table staff add column if not exists kind text not null default 'room';   -- 'room' | 'management'

create table if not exists class_info (
  class text primary key,
  homeroom text,
  room text,
  note text
);
alter table class_info enable row level security;
drop policy if exists r_class_info on class_info;
create policy r_class_info on class_info for select using (is_member());
drop policy if exists w_class_info on class_info;
create policy w_class_info on class_info for all using (is_manager()) with check (is_manager());

-- Students' tracking is part of the student record: only the admin may add or change it.
drop policy if exists i_track on track;
create policy i_track on track for insert with check (is_manager());
drop policy if exists u_track on track;
create policy u_track on track for update using (is_manager()) with check (is_manager());

-- One-time data syncs applied by scripts/migrate.mjs (keyed by content hash)
create table if not exists applied_syncs (hash text primary key, at timestamptz not null default now());
alter table applied_syncs enable row level security;

-- =====================================================================
-- v5: invite codes — the admin creates a code, the new staff member signs up with it
-- (no email needed: phone number + own password). Server-only table.
-- =====================================================================
create table if not exists invites (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  role app_role not null default 'staff',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null
);
alter table invites enable row level security;
revoke all on invites from anon, authenticated;

-- =====================================================================
-- v6: Face ID / Touch ID sign-in (WebAuthn passkeys). Server-only tables.
-- =====================================================================
create table if not exists passkeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credential_id text not null unique,
  public_key text not null,          -- base64url COSE key
  counter bigint not null default 0,
  transports text[],
  device text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists passkeys_user_idx on passkeys(user_id);
alter table passkeys enable row level security;
revoke all on passkeys from anon, authenticated;

create table if not exists webauthn_challenges (
  id uuid primary key default gen_random_uuid(),
  challenge text not null,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table webauthn_challenges enable row level security;
revoke all on webauthn_challenges from anon, authenticated;

-- =====================================================================
-- v7: staff profile photos (private bucket, served through the app to signed-in staff only)
-- =====================================================================
alter table staff add column if not exists photo_path text;
alter table staff add column if not exists photo_v int not null default 0;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false) on conflict (id) do nothing;

-- v8: a photo for users who aren't linked to a teacher (e.g. the admin)
alter table profiles add column if not exists photo_path text;
alter table profiles add column if not exists photo_v int not null default 0;
