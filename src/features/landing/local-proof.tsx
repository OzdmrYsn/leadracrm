"use client";

import { useId, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { SearchInput } from "@/components/ui/field";
import { tr } from "@/i18n/tr";
import { fold } from "@/lib/text";

// Örnek kişiler: gerçek değildir. Adlar Türkçe harflerin aramada nasıl eşleştiğini göstermek için seçildi.
const PEOPLE = [
  { name: "Işık Mobilya", city: "İstanbul", amount: 128475050, at: "2026-12-02T11:30:00Z" },
  { name: "İpek Doğan", city: "İzmir", amount: 4150000, at: "2026-11-28T07:15:00Z" },
  { name: "Ilgaz Kaya", city: "Ankara", amount: 9600000, at: "2026-11-30T13:45:00Z" },
  { name: "Şule Ağaoğlu", city: "Bursa", amount: 1850000, at: "2026-12-01T09:00:00Z" },
  { name: "Çağrı Öztürk", city: "Iğdır", amount: 3200050, at: "2026-11-25T15:20:00Z" },
];

const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 2 });
const when = new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", weekday: "long", hour: "2-digit", minute: "2-digit" });

/**
 * "Türkiye'ye göre yapılmış" iddiasının kanıtı, ürünün kendi parçalarıyla: arama Türkçe harfleri eşleştirir
 * (ı/I, i/İ), tutarlar ₺ ile ve Türkçe ayraçlarla, tarihler Türkçe gün ve ay adlarıyla yazılır. Hepsi canlıdır.
 */
export function LocalProof() {
  const t = tr.landing.local;
  const id = useId();
  const [query, setQuery] = useState("ışık");
  const needle = fold(query);
  const found = needle ? PEOPLE.filter((person) => fold(`${person.name} ${person.city}`).includes(needle)) : PEOPLE;

  return (
    <div className="flex flex-col overflow-hidden rounded-3xl bg-bg shadow-mkt">
      <div className="flex flex-col gap-1.5 border-b border-mkt-line p-5">
        <label htmlFor={id} className="text-sm font-semibold text-mkt-ink">
          {t.searchLabel}
        </label>
        <SearchInput id={id} value={query} onChange={(event) => setQuery(event.target.value)} aria-describedby={`${id}-hint`} />
        <p id={`${id}-hint`} className="text-xs text-mkt-ink-soft">
          {t.searchHint}
        </p>
      </div>
      <table className="w-full border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr className="text-xs text-mkt-ink-soft">
            <th scope="col" className="border-b border-mkt-line bg-mkt-mint px-5 py-2.5 font-medium">
              {tr.contacts.title}
            </th>
            <th scope="col" className="border-b border-mkt-line bg-mkt-mint px-5 py-2.5 text-right font-medium">
              {t.amountLabel}
            </th>
            <th scope="col" className="hidden border-b border-mkt-line bg-mkt-mint px-5 py-2.5 font-medium sm:table-cell">
              {t.dateLabel}
            </th>
          </tr>
        </thead>
        <tbody aria-live="polite">
          {found.map((person) => (
            <tr key={person.name}>
              <td className="border-b border-mkt-line px-5 py-3">
                <span className="flex items-center gap-2.5">
                  <Avatar name={person.name} size="sm" locale="tr-TR" decorative />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-semibold text-mkt-ink">{person.name}</span>
                    <span className="text-xs text-mkt-ink-soft">{person.city}</span>
                  </span>
                </span>
              </td>
              <td className="border-b border-mkt-line px-5 py-3 text-right font-semibold text-mkt-ink tabular-nums">{money.format(person.amount / 100)}</td>
              <td className="hidden border-b border-mkt-line px-5 py-3 text-mkt-ink-soft sm:table-cell">{when.format(new Date(person.at))}</td>
            </tr>
          ))}
          {found.length === 0 ? (
            <tr>
              <td colSpan={3} className="px-5 py-6 text-center text-sm text-mkt-ink-soft">
                {t.none}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <p className="px-5 py-3 text-xs text-mkt-ink-soft">{t.sample}</p>
    </div>
  );
}
