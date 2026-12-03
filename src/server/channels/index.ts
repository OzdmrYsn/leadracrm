import type { ChannelKind } from "@/lib/types";
import { telegram } from "./telegram";
import { instagram, messenger } from "./meta-messaging";
import { viber } from "./viber";
import { whatsapp } from "./whatsapp";
import type { ChannelAdapter } from "./types";

// Bağlanabilen kanallar. Listede olmayan tür "sırada"dır.
const adapters: Partial<Record<ChannelKind, ChannelAdapter<never>>> = {
  telegram: telegram as ChannelAdapter<never>,
  whatsapp: whatsapp as ChannelAdapter<never>,
  facebook: messenger as ChannelAdapter<never>,
  instagram: instagram as ChannelAdapter<never>,
  viber: viber as ChannelAdapter<never>,
};

export function adapterFor(kind: ChannelKind): ChannelAdapter | null {
  return (adapters[kind] as ChannelAdapter | undefined) ?? null;
}

export { ChannelError } from "./types";
export type { InboundEvent, InboundMedia, SendFailure } from "./types";
