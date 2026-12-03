// Fiyat: planların sabit tablosu (lib/plans). Kullanıcı 2026-12-03'te üç plan ve dolar fiyatı seçti.
import { PRICE, type Price } from "@/lib/billing";

export function billingPrice(): Price {
  return PRICE;
}
