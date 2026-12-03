-- E-posta değiştirme: yeni adres, oraya gönderilen bağlantı açılınca geçerli olur. Belirteç yeni adresi taşır.
alter table auth_tokens drop constraint if exists auth_tokens_kind_check;
alter table auth_tokens add constraint auth_tokens_kind_check check (kind in ('verify', 'reset', 'email'));
alter table auth_tokens add column if not exists new_email citext;
