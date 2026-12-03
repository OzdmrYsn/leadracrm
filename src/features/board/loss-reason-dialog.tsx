"use client";

import { useId, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Field } from "@/components/ui/field";
import { Dialog } from "@/components/ui/overlay";
import { Select } from "@/components/ui/select";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useSetLossReason } from "@/lib/hooks";
import type { Id, LossReason } from "@/lib/types";

/** Panoda bir lead kaybedildi olarak kapatılınca nedenini sorar. Atlanabilir; neden sonradan lead kartından da seçilir. */
export function LossReasonDialog({ ws, lead, reasons, onClose }: { ws: string; lead: { id: Id; name: string } | null; reasons: LossReason[]; onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const save = useSetLossReason(ws);
  // Seçim ve hata, hangi lead için yapıldıklarıyla birlikte tutulur; pencere kapanınca ya da başka bir lead için açılınca boş başlar.
  const [choice, setChoice] = useState<{ leadId: Id; reasonId: string } | null>(null);
  const [problem, setProblem] = useState<{ leadId: Id; text: string } | null>(null);
  const reasonId = lead && choice?.leadId === lead.id ? choice.reasonId : "";
  const problemText = lead && problem?.leadId === lead.id ? problem.text : null;
  const close = () => {
    setChoice(null);
    setProblem(null);
    onClose();
  };

  return (
    <Dialog
      title={t.board.lossTitle}
      description={lead ? fill(t.board.lossBody, { name: lead.name }) : undefined}
      closeLabel={t.common.close}
      open={lead !== null}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      footer={
        lead ? (
          <>
            <Button variant="ghost" onClick={close}>
              {t.board.lossSkip}
            </Button>
            <Button
              variant="primary"
              disabled={!reasonId}
              loading={save.isPending}
              onClick={() =>
                save.mutate(
                  { leadId: lead.id, lossReasonId: reasonId },
                  { onSuccess: close, onError: (error) => setProblem({ leadId: lead.id, text: errorText(error, t) }) },
                )
              }
            >
              {t.common.save}
            </Button>
          </>
        ) : null
      }
    >
      {lead ? (
        <div className="flex flex-col gap-4">
          {problemText ? (
            <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
              {problemText}
            </Notice>
          ) : null}
          <Field id={`${id}-reason`} label={t.lead.lossReason}>
            <Select
              id={`${id}-reason`}
              value={reasonId}
              onValueChange={(next) => setChoice({ leadId: lead.id, reasonId: next })}
              placeholder={t.lead.noLossReason}
              options={reasons.map((reason) => ({ value: reason.id, label: reason.name }))}
            />
          </Field>
        </div>
      ) : null}
    </Dialog>
  );
}
