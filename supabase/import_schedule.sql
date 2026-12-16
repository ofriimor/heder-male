-- Applied on every build by scripts/migrate.mjs (idempotent: create or replace).

-- Atomic schedule import from the room's Excel (called only with the service role).
-- Keeps existing rows (and their logs, tracking, codes) wherever the natural key matches.
create or replace function import_schedule(p jsonb, actor uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  added int := 0; updated int := 0; removed int := 0; new_students int := 0; new_staff int := 0; tt int := 0;
begin
  -- attribute every change to the admin who ran the import (audit trigger reads auth.uid())
  if actor is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', actor)::text, true);
  end if;
  -- staff (by name)
  with ins as (
    insert into staff (name) select x from jsonb_array_elements_text(p->'staff') x
    on conflict (name) do nothing returning 1)
  select count(*) into new_staff from ins;

  -- students (by name + class); never deletes
  with src as (select s->>'name' as name, s->>'class' as class from jsonb_array_elements(p->'students') s),
  ins as (
    insert into students (name, class)
    select name, class from src where not exists (select 1 from students t where t.name = src.name and t.class = src.class)
    returning 1)
  select count(*) into new_students from ins;

  -- incoming lessons with their natural key
  create temp table _in on commit drop as
  select (l->>'day')::smallint as day, (l->>'hour')::smallint as hour, nullif(l->>'class','') as class,
         nullif(l->>'teacher','') as teacher, nullif(l->>'co','') as co, l->>'subject' as subject,
         nullif(l->>'replaces','') as replaces, nullif(l->>'from_room','') as from_room, l->>'status' as status,
         nullif(l->>'note','') as note, coalesce((l->>'needs_check')::boolean, false) as needs_check,
         coalesce(l->'students', '[]'::jsonb) as students,
         concat_ws('|', l->>'day', l->>'hour', coalesce(l->>'class',''), coalesce(l->>'teacher',''), l->>'subject') as k
  from jsonb_array_elements(p->'lessons') l;

  create temp table _cur on commit drop as
  select l.id, concat_ws('|', l.day, l.hour, coalesce(l.class,''), coalesce(s.name,''), l.subject) as k
  from lessons l left join staff s on s.id = l.teacher_id;

  with del as (delete from lessons where id in (select id from _cur where k not in (select k from _in)) returning 1)
  select count(*) into removed from del;

  with up as (
    update lessons l set co_teacher_id = (select id from staff where name = i.co), replaces = i.replaces,
      from_room = i.from_room, status = i.status, note = i.note, needs_check = i.needs_check
    from _in i join _cur c on c.k = i.k
    where l.id = c.id
      and (l.co_teacher_id, l.replaces, l.from_room, l.status, l.note, l.needs_check)
          is distinct from ((select id from staff where name = i.co), i.replaces, i.from_room, i.status, i.note, i.needs_check)
    returning 1)
  select count(*) into updated from up;

  with ins as (
    insert into lessons (day, hour, class, subject, teacher_id, co_teacher_id, replaces, from_room, status, note, needs_check)
    select i.day, i.hour, i.class, i.subject, (select id from staff where name = i.teacher), (select id from staff where name = i.co),
           i.replaces, i.from_room, i.status, i.note, i.needs_check
    from _in i where i.k not in (select k from _cur) returning 1)
  select count(*) into added from ins;

  -- student links for every lesson in the file
  create temp table _ids on commit drop as
  select l.id, concat_ws('|', l.day, l.hour, coalesce(l.class,''), coalesce(s.name,''), l.subject) as k
  from lessons l left join staff s on s.id = l.teacher_id;
  delete from lesson_students where lesson_id in (select d.id from _ids d join _in i on i.k = d.k);
  insert into lesson_students (lesson_id, student_id)
  select distinct d.id, st.id
  from _in i join _ids d on d.k = i.k
  cross join lateral jsonb_array_elements(i.students) x
  join students st on st.name = x->>'name' and st.class = x->>'class'
  on conflict do nothing;

  -- class timetables: only what changed, for classes present in the file
  create temp table _tt on commit drop as
  select distinct on (t->>'class', t->>'day', t->>'hour') t->>'class' as class, (t->>'day')::smallint as day, (t->>'hour')::smallint as hour, t->>'subject' as subject, nullif(t->>'teacher','') as teacher
  from jsonb_array_elements(p->'timetable') t;
  delete from timetable x where x.class in (select distinct class from _tt)
    and not exists (select 1 from _tt n where n.class = x.class and n.day = x.day and n.hour = x.hour);
  with ins as (
    insert into timetable (class, day, hour, subject, teacher)
    select class, day, hour, subject, teacher from _tt
    on conflict (class, day, hour) do update set subject = excluded.subject, teacher = excluded.teacher
      where timetable.subject is distinct from excluded.subject or timetable.teacher is distinct from excluded.teacher
    returning 1)
  select count(*) into tt from ins;

  return jsonb_build_object('added', added, 'updated', updated, 'removed', removed,
                            'new_students', new_students, 'new_staff', new_staff, 'timetable', tt);
end $$;
revoke execute on function import_schedule(jsonb, uuid) from public, anon, authenticated;
