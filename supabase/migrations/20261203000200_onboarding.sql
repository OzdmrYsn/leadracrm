-- İlk giriş soruları: yöneticinin yanıtları (ekip büyüklüğü, neden, sektör, rol, kanallar) ve soruların bitip bitmediği.
-- onboarded_at boşsa yönetici ilk girişte soruları görür. Varsayılan now(): var olan ve örnek verideki çalışma alanlarına
-- sorulmaz; yalnız kayıtla açılan yeni çalışma alanında boş bırakılır (accounts.createAccount).
alter table workspaces
  add column onboarding jsonb,
  add column onboarded_at timestamptz default now();

comment on column workspaces.onboarding is 'İlk giriş sorularının yanıtları; soruları geçen yöneticide boş kalır.';
comment on column workspaces.onboarded_at is 'Sorular yanıtlandığında ya da geçildiğinde; boşsa yönetici ilk girişte soruları görür.';
