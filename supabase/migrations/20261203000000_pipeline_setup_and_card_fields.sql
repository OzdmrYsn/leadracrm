-- Pano kurulumu ve kart görünümü.
--
-- 1) Yeni çalışma alanı hazır ara aşamalarla açılmaz: ana pipeline yalnız sistem aşamalarıyla (gelen talepler,
--    kazanıldı, kaybedildi) kurulur; ara aşamaları yönetici kendisi yazar. Aşama adı verilirse (tanıtım
--    sayfasındaki kurulum) onlarla kurulur.
-- 2) Panodaki kartta hangi bilgilerin görüneceği pipeline başına seçilir. Anahtarlar uygulamada denetlenir:
--    contact, company, phone, email, price, lastMessage, tags, responsible, time, task, source, created ve
--    field:<özel alan kimliği>.

alter table pipelines
  add column card_fields text[] not null
    default array['contact', 'company', 'lastMessage', 'tags', 'price', 'time', 'responsible', 'task'],
  add constraint pipelines_card_fields_size check (cardinality(card_fields) <= 40);

create or replace function app.create_workspace(
  p_name text,
  p_slug text,
  p_stage_names text[] default array[]::text[],
  p_task_type_names text[] default array['Follow-up', 'Meeting']
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_ws uuid;
  v_pipeline uuid;
  i int;
  palette smallint[] := array[1, 2, 3, 5, 7];
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'insufficient_privilege';
  end if;
  if coalesce(cardinality(p_task_type_names), 0) = 0 then
    raise exception 'task_type_names_required' using errcode = 'check_violation';
  end if;

  insert into workspaces (name, slug, created_by) values (p_name, p_slug, v_user) returning id into v_ws;
  insert into workspace_members (workspace_id, user_id, is_admin) values (v_ws, v_user, true);
  insert into subscriptions (workspace_id, trial_ends_at) values (v_ws, now() + interval '14 days');

  insert into pipelines (workspace_id, name, is_main) values (v_ws, 'Sales', true) returning id into v_pipeline;
  insert into stages (workspace_id, pipeline_id, name, sort, kind, color)
    values (v_ws, v_pipeline, 'Incoming', 10, 'incoming', 8);
  for i in 1 .. coalesce(cardinality(p_stage_names), 0) loop
    insert into stages (workspace_id, pipeline_id, name, sort, kind, color)
      values (v_ws, v_pipeline, p_stage_names[i], 10 + i * 10, 'open', palette[1 + (i - 1) % cardinality(palette)]);
  end loop;
  insert into stages (workspace_id, pipeline_id, name, sort, kind, color) values
    (v_ws, v_pipeline, 'Won', 10000, 'won', 4),
    (v_ws, v_pipeline, 'Lost', 11000, 'lost', 6);

  for i in 1 .. cardinality(p_task_type_names) loop
    insert into task_types (workspace_id, name, is_system, sort) values (v_ws, p_task_type_names[i], true, i * 10);
  end loop;

  insert into sources (workspace_id, kind, name, pipeline_id) values (v_ws, 'manual', 'Manual', v_pipeline);
  return v_ws;
end $$;
