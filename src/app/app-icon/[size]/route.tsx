import { appIcon } from "@/server/brand/app-icon";

// Telefona kurulumda kullanılan PNG simgeler: /app-icon/192, /app-icon/512 ve kenarı kırpılabilen /app-icon/maskable.
export async function GET(_request: Request, ctx: RouteContext<"/app-icon/[size]">) {
  const { size } = await ctx.params;
  if (size === "maskable") return appIcon(512, { padded: true });
  if (size === "192" || size === "512") return appIcon(Number(size), { rounded: true });
  return new Response("not found", { status: 404 });
}
