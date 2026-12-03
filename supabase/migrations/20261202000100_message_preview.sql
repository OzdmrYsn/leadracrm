-- Konuşma önizlemesi Türkçe: ekli mesajda türün adı ve varsa açıklaması ("[Fotoğraf] Ölçü çizimi").
create or replace function app.message_preview(p_type text, p_body text, p_has_file boolean) returns text
language sql immutable set search_path = public, pg_temp as $$
  select left(case
    when p_has_file or p_type <> 'text' then
      (case p_type
        when 'picture' then '[Fotoğraf]'
        when 'video' then '[Video]'
        when 'voice' then '[Sesli mesaj]'
        when 'audio' then '[Ses]'
        when 'sticker' then '[Çıkartma]'
        when 'location' then '[Konum]'
        when 'contact' then '[Kişi kartı]'
        when 'template' then '[Şablon]'
        else '[Dosya]' end) || coalesce(' ' || nullif(p_body, ''), '')
    else coalesce(p_body, '')
  end, 140)
$$;

create or replace function app.messages_touch_conversation() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_lead uuid;
begin
  update conversations c set
    last_message_at = new.created_at,
    last_message_preview = app.message_preview(new.type, new.body, new.file_id is not null),
    last_inbound_at = case when new.direction = 'in' then new.created_at else c.last_inbound_at end,
    unread_count = case when new.direction = 'in' then c.unread_count + 1 else c.unread_count end,
    status = case when new.direction = 'in' then 'open' else c.status end,
    closed_at = case when new.direction = 'in' then null else c.closed_at end
  where c.id = new.conversation_id
  returning c.lead_id into v_lead;

  if v_lead is not null then
    update leads set last_message_at = new.created_at where id = v_lead;
  end if;
  return null;
end $$;
