// Sunucu açılışında bir kez çalışır. Geliştirmede gecikmeli tetikleyicileri işleyen döngüyü kurar; üretimde bu iş
// /api/jobs/automations ucunun zamanlanmış çağrısıyla yapılır.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "development") return;
  const { startDevJobs } = await import("./server/dev-jobs");
  startDevJobs();
}
