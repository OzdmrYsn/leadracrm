// Dosya saklama: sohbet ekleri. STORAGE_DIR verilmişse oraya, verilmemişse geliştirmede proje içindeki .data/uploads
// klasörüne yazılır. Üretimde STORAGE_DIR yoksa saklama kapalıdır (ek gönderilemez). Anahtar çalışma alanı ve dosya
// kimliğinden oluşur (ikisi de uuid); kullanıcının verdiği dosya adı yola hiç girmez.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DataError } from "./errors";
import { isProduction } from "./env";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function root(): string | null {
  if (process.env.STORAGE_DIR) return path.resolve(process.env.STORAGE_DIR);
  return isProduction() ? null : path.join(process.cwd(), ".data", "uploads");
}

export const storageAvailable = () => root() !== null;

function locate(key: string): string {
  const base = root();
  if (!base) throw new DataError(503, "storage_unavailable", "file storage is not configured");
  const [workspace, file] = key.split("/");
  if (!UUID.test(workspace ?? "") || !UUID.test(file ?? "")) throw new DataError(400, "bad_key", "invalid storage key");
  return path.join(base, workspace, file);
}

export const storageKey = (workspaceId: string, fileId: string) => `${workspaceId}/${fileId}`;

export async function putObject(key: string, bytes: Uint8Array): Promise<void> {
  const target = locate(key);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes, { flag: "wx" });
}

export async function getObject(key: string): Promise<Buffer> {
  try {
    return await readFile(locate(key));
  } catch (error) {
    if (error instanceof DataError) throw error;
    throw new DataError(404, "not_found", "file not found");
  }
}

export async function removeObject(key: string): Promise<void> {
  await rm(locate(key), { force: true });
}
