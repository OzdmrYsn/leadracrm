import { currentUserId } from "@/server/auth";
import { db } from "@/server/db";

// Kurulu uygulamanın açılış adresi: oturum varsa kullanıcının ilk çalışma alanının Bugün ekranına, yoksa girişe gider.
export async function GET(request: Request) {
  const userId = await currentUserId();
  let target = "/login";
  if (userId) {
    const [row] = await db()<Array<{ slug: string }>>`
      select w.slug from workspace_members m join workspaces w on w.id = m.workspace_id
      where m.user_id = ${userId} and m.is_active order by m.created_at, w.slug limit 1`;
    if (row) target = `/w/${row.slug}/home`;
  }
  return Response.redirect(new URL(target, request.url), 307);
}
