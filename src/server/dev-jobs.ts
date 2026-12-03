// Yalnız geliştirme: üretimde dakikada bir çağrılan zamanlanmış işin yerel taklidi. Süresi dolan gecikmeli
// tetikleyicileri yarım dakikada bir çalıştırır. Sunucu yeniden yüklense de tek bir döngü kurulur.
import { asService } from "./db";
import { runQueued } from "./pg/automations";

const KEY = Symbol.for("leadra.devJobs");

export function startDevJobs(): void {
  const store = globalThis as unknown as Record<symbol, unknown>;
  if (store[KEY]) return;
  store[KEY] = setInterval(() => {
    // Hata (ör. veritabanı sıfırlanırken) bir sonraki tura bırakılır.
    asService((sql) => runQueued(sql, { limit: 200 })).catch(() => undefined);
  }, 30_000);
}
