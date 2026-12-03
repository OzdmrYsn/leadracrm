import { z } from "zod";
import { CHANNEL_CHOICES, REASONS, ROLES, SECTORS, TEAM_SIZES } from "@/lib/onboarding";
import { finishOnboarding } from "@/server/data";
import { handle, readBody } from "@/server/http";

// İlk giriş soruları: yanıtlar (ya da geçildiyse null) ve nasıl başlanacağı. Bir kez gönderilir.
const unique = <T extends string>(values: readonly [T, ...T[]]) =>
  z
    .array(z.enum(values))
    .max(values.length)
    .transform((list) => [...new Set(list)]);

const schema = z
  .object({
    answers: z
      .object({
        teamSize: z.enum(TEAM_SIZES).nullable(),
        reasons: unique(REASONS),
        sector: z.enum(SECTORS).nullable(),
        role: z.enum(ROLES).nullable(),
        channels: unique(CHANNEL_CHOICES),
      })
      .strict()
      .nullable(),
    start: z.enum(["ready", "self"]).nullable(),
  })
  .strict();

export async function POST(request: Request, ctx: RouteContext<"/api/w/[ws]/onboarding">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    return Response.json(await finishOnboarding(ws, await readBody(request, schema)));
  });
}
