export function isSubscriptionInRange(
  sub: { startMonth: Date | string | null; endMonth: Date | string | null },
  year: number,
  monthIdx: number // 0-indexed
): boolean {
  const targetKey = year * 12 + monthIdx;

  if (sub.startMonth) {
    const s = new Date(sub.startMonth);
    const startKey = s.getFullYear() * 12 + s.getMonth();
    if (targetKey < startKey) return false;
  }
  if (sub.endMonth) {
    const e = new Date(sub.endMonth);
    const endKey = e.getFullYear() * 12 + e.getMonth();
    if (targetKey > endKey) return false;
  }
  return true;
}

export type SubValidityStatus =
  | { kind: "ongoing" }
  | { kind: "upcoming"; startKey: number; total: number }
  | { kind: "ended"; endKey: number; total: number }
  | { kind: "active-limited"; current: number; total: number };

export function getSubValidityStatus(
  sub: { startMonth: Date | string | null; endMonth: Date | string | null },
  now: Date
): SubValidityStatus {
  if (!sub.startMonth || !sub.endMonth) return { kind: "ongoing" };

  const s = new Date(sub.startMonth);
  const e = new Date(sub.endMonth);
  const startKey = s.getFullYear() * 12 + s.getMonth();
  const endKey = e.getFullYear() * 12 + e.getMonth();
  const nowKey = now.getFullYear() * 12 + now.getMonth();
  const total = endKey - startKey + 1;

  if (nowKey < startKey) return { kind: "upcoming", startKey, total };
  if (nowKey > endKey) return { kind: "ended", endKey, total };
  return { kind: "active-limited", current: nowKey - startKey + 1, total };
}

/** What a subscription costs per month on average (a 360 charge every two months is 180). */
export function monthlyAmount(sub: { amount: number; intervalMonths?: number }): number {
  return sub.intervalMonths && sub.intervalMonths > 1 ? sub.amount / sub.intervalMonths : sub.amount;
}

/** Whether the subscription charges in this month: in its period and, if it is every N months, on its cycle. */
export function chargesInMonth(
  sub: { startMonth: Date | string | null; endMonth: Date | string | null; intervalMonths?: number },
  year: number,
  monthIdx: number // 0-indexed
): boolean {
  if (!isSubscriptionInRange(sub, year, monthIdx)) return false;
  const interval = sub.intervalMonths ?? 1;
  if (interval <= 1) return true;
  if (!sub.startMonth) return false; // an every-N-months cycle counts from a first month
  const s = new Date(sub.startMonth);
  return (year * 12 + monthIdx - (s.getFullYear() * 12 + s.getMonth())) % interval === 0;
}
