// Birden çok rotanın paylaştığı girdi şemaları.
import { z } from "zod";
import type { WebFormFieldKey } from "@/lib/types";

const id = z.string().min(1).max(64);

const action = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("change_responsible"),
    settings: z.discriminatedUnion("mode", [
      z.object({ mode: z.literal("user"), userId: id }),
      z.object({ mode: z.literal("round_robin"), userIds: z.array(id).min(1).max(50) }),
    ]),
  }),
  z.object({
    kind: z.literal("add_task"),
    settings: z.object({
      typeId: id,
      text: z.string().trim().max(2000).default(""),
      // En çok bir yıl sonrası.
      dueInMinutes: z.number().int().min(0).max(525_600),
      responsible: id,
    }),
  }),
  z.object({ kind: z.literal("change_stage"), settings: z.object({ stageId: id }) }),
  z.object({
    kind: z.literal("edit_tags"),
    settings: z.object({ add: z.array(id).max(20).default([]), remove: z.array(id).max(20).default([]) }),
  }),
]);

const condition = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("tags"), tagIds: z.array(id).min(1).max(20) }),
  z.object({ kind: z.literal("no_tags") }),
  z.object({ kind: z.literal("responsible"), userIds: z.array(id).min(1).max(50) }),
  z.object({
    kind: z.literal("price"),
    minMinor: z.number().int().min(0).max(1e15).nullable(),
    maxMinor: z.number().int().min(0).max(1e15).nullable(),
  }),
  z.object({ kind: z.literal("source"), sources: z.array(z.string().min(1).max(80)).min(1).max(30) }),
  z.object({ kind: z.literal("field"), fieldId: id, op: z.enum(["filled", "empty", "is"]), value: z.string().trim().max(500).optional() }),
]);

const trigger = z.object({
  stageId: id,
  onEvent: z.enum(["lead_created", "stage_entered", "entered_or_created"]),
  conditions: z.array(condition).max(10).default([]),
  // En çok 30 gün.
  delaySeconds: z.number().int().min(0).max(2_592_000).default(0),
  isActive: z.boolean().optional(),
  applyToExisting: z.boolean().optional(),
});

/** Yeni tetikleyici: olay + eylem. */
export const automationSchema = z.intersection(trigger, action);

/** Güncelleme: yalnız aç/kapat, ya da olay ve eylemin tamamı. */
export const automationPatchSchema = z.union([automationSchema, z.object({ isActive: z.boolean() }).strict()]);

const accessLevel = z.enum(["none", "own", "group", "all"]);
const recordRights = z.object({ view: accessLevel, edit: accessLevel, add: z.boolean(), delete: accessLevel, export: accessLevel });

/** Yetki matrisinin tamamı. Kısmi matris kabul edilmez: eksik bir hücre sessizce "yok" olmasın. */
export const rightsSchema = z.object({
  leads: recordRights,
  contacts: recordRights,
  companies: recordRights,
  tasks: z.object({ view: accessLevel, edit: accessLevel, delete: accessLevel }),
  inbox: z.object({ view: accessLevel }),
});

export const memberPatchSchema = z.object({
  isAdmin: z.boolean().optional(),
  isActive: z.boolean().optional(),
  groupId: id.nullable().optional(),
  rights: rightsSchema.optional(),
});

export const groupSchema = z.object({ name: z.string().trim().min(1).max(80) });

export const workspacePatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  timezone: z.string().min(1).max(64).optional(),
  timeFormat: z.enum(["12", "24"]).optional(),
  dateFormat: z.enum(["text", "dmy", "mdy", "ymd"]).optional(),
});

export const profilePatchSchema = z.object({ name: z.string().trim().min(1).max(120) });

/** Ya atama ya durum: tek istekte biri. */
export const conversationPatchSchema = z.union([z.object({ assignedUserId: id.nullable() }).strict(), z.object({ status: z.enum(["open", "closed"]) }).strict()]);

export const nameSchema = (max: number) => z.object({ name: z.string().trim().min(1).max(max) });

export const savedFilterSchema = z.object({
  name: z.string().trim().min(1).max(80),
  // İçeriği ekran belirler; sunucu yalnız boyutunu sınırlar.
  criteria: z.record(z.string(), z.unknown()).refine((value) => JSON.stringify(value).length <= 4000, "criteria is too large"),
});

export const templateSchema = z.object({ name: z.string().trim().min(1).max(120), body: z.string().trim().min(1).max(4000) });
export const templatePatchSchema = templateSchema.partial();

export const webFormSchema = z.object({
  title: z.string().trim().max(120).default(""),
  intro: z.string().trim().max(1000).default(""),
  fields: z
    .array(
      z.object({
        key: z
          .string()
          .regex(/^(contact|phone|email|company|message|custom:[0-9a-f-]{36})$/)
          .transform((value) => value as WebFormFieldKey),
        label: z.string().trim().min(1).max(80),
        required: z.boolean(),
      }),
    )
    .min(1)
    .max(20)
    .refine((fields) => new Set(fields.map((field) => field.key)).size === fields.length, "fields must be unique")
    // Kişiye ulaşılamayan bir talep işe yaramaz: ad, telefon ya da e-postadan biri formda olmalı.
    .refine((fields) => fields.some((field) => ["contact", "phone", "email"].includes(field.key)), "form needs a name, phone or email field"),
  submitLabel: z.string().trim().max(40).default(""),
  successMessage: z.string().trim().max(400).default(""),
});

export const intakeSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    kind: z.enum(["generic", "google_sheets", "form"]),
    provider: z.enum(["generic", "google_sheets", "google_forms", "zapier", "make", "n8n", "web_form"]).optional(),
    stageId: id,
    tagId: id.nullable().optional(),
    form: webFormSchema.optional(),
  })
  .refine((input) => (input.kind === "form") === (input.form !== undefined), { message: "form is required for kind form only", path: ["form"] });

export const intakePatchSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  stageId: id.optional(),
  tagId: id.nullable().optional(),
  isActive: z.boolean().optional(),
  form: webFormSchema.optional(),
});

/** Barındırılan formdan gelen gönderim. website tuzak alandır: insan görmez, dolu gelirse gönderim sessizce atılır. */
export const formSubmitSchema = z.object({
  values: z.record(z.string().max(60), z.union([z.string().max(2000), z.boolean()])),
  submissionId: z.uuid(),
  website: z.string().max(200).optional(),
  /** Sayfanın açıldığı an (ms). Birkaç saniyeden kısa sürede gönderilen form bot sayılır. */
  startedAt: z.number().int().nonnegative(),
});

/* ---------- hesap ---------- */

const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: emailField,
  password: z.string().min(8).max(200),
  workspaceName: z.string().trim().min(1).max(120),
  /** Tanıtım sayfasında yazılan aşamalar: açık aşamalar sırasıyla ve kazanılan aşamanın adı. Aynı ad iki kez olamaz. */
  stages: z
    .object({
      open: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
      won: z.string().trim().min(1).max(40),
    })
    .refine((value) => new Set(value.open.map((name) => name.toLocaleLowerCase("tr-TR"))).size === value.open.length, { message: "stage names must be unique" })
    .optional(),
});

export const loginSchema = z.object({ email: emailField, password: z.string().min(1).max(200) });

export const forgotSchema = z.object({ email: emailField });

/* ---------- Google tabloları ---------- */

const spreadsheetId = z.string().trim().min(1).max(255).regex(/^[A-Za-z0-9_-]+$/);

export const sheetInspectSchema = z.object({ accountId: id, spreadsheetId });

export const sheetLinkSchema = z.object({
  accountId: id,
  spreadsheetId,
  sheetId: z.number().int().min(0),
  name: z.string().trim().min(1).max(120),
  stageId: id,
  tagId: id.nullable().optional(),
  importExisting: z.boolean().optional(),
});
