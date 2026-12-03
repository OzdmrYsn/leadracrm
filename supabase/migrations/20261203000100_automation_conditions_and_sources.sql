-- Tetikleyicilere "oluşturulduğunda ya da taşındığında" olayı; lead kaynağının kaydı.
-- Koşullar (automations.conditions) ve gecikme (automations.delay_seconds, automation_runs.run_at) için
-- sütunlar ilk şemada vardı; bu dosya yalnız eksik olay türünü ve kaynak eşlemesini ekler.

-- 1) Yeni olay: lead bu aşamada oluşturulduğunda ya da bu aşamaya taşındığında.
alter table automations drop constraint if exists automations_on_event_check;
alter table automations add constraint automations_on_event_check check (on_event in (
  'stage_entered', 'lead_created', 'entered_or_created', 'message_received', 'responsible_changed', 'no_reply'));

-- Gecikmeli çalıştırmalar sırayla ve tek kez alınsın diye: zamanı gelmiş sıradaki işler.
create index if not exists automation_runs_queued_idx on automation_runs (run_at, id) where status = 'queued';

-- 2) Kaynak: her kanal ve her lead kapısı (form, tablo, API) için bir kayıt; içe aktarmada verilen ad başına
-- bir kayıt; elle eklenenler için çalışma alanı başına bir kayıt. Kanal ya da kapı silinince kayıt adıyla kalır.
alter table sources add column if not exists intake_id uuid;
alter table sources add constraint sources_intake_fk
  foreign key (workspace_id, intake_id) references lead_intakes (workspace_id, id) on delete set null (intake_id);
create unique index if not exists sources_channel_one on sources (channel_id) where channel_id is not null;
create unique index if not exists sources_intake_one on sources (intake_id) where intake_id is not null;
create unique index if not exists sources_manual_one on sources (workspace_id) where kind = 'manual';
create unique index if not exists sources_import_one on sources (workspace_id, name) where kind = 'import';

-- Var olan kanallar ve kapılar için kaynak kaydı.
insert into sources (workspace_id, kind, name, channel_id)
select c.workspace_id, case when c.kind = 'livechat' then 'chat_button' else 'channel' end, c.name, c.id
from channels c
on conflict (channel_id) where channel_id is not null do nothing;

insert into sources (workspace_id, kind, name, intake_id)
select i.workspace_id, case i.kind when 'form' then 'webform' when 'google_sheets' then 'google_sheets' else 'api' end, i.name, i.id
from lead_intakes i
on conflict (intake_id) where intake_id is not null do nothing;

-- Var olan lead'ler: ilk konuşmasının kanalı ya da onu oluşturan kapı.
update leads l set source_id = s.id
from (
  select distinct on (cv.lead_id) cv.lead_id, cv.channel_id
  from conversations cv where cv.lead_id is not null
  order by cv.lead_id, cv.created_at, cv.id
) first_conversation
join sources s on s.channel_id = first_conversation.channel_id
where l.id = first_conversation.lead_id and l.source_id is null;

update leads l set source_id = s.id
from lead_intake_events e
join sources s on s.intake_id = e.intake_id
where e.lead_id = l.id and l.source_id is null;
