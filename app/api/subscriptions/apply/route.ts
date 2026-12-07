import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { isSubscriptionInRange } from "@/lib/subscriptionRange";

export async function POST() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed

  const monthStart = new Date(year, month, 1);
  const monthEnd = new Date(year, month + 1, 1);

  // Subscriptions synced from home-hub are not charged from here: each charge already
  // arrives as a synced expense, so booking them again would count it twice.
  const activeSubscriptions = (
    await prisma.subscription.findMany({ where: { userId: user.id, isActive: true, source: null } })
  ).filter((sub) => isSubscriptionInRange(sub, year, month));

  let inserted = 0;

  for (const sub of activeSubscriptions) {
    try {
      const existing = await prisma.transaction.findFirst({
        where: {
          userId: user.id,
          description: sub.name,
          amount: sub.amount,
          date: { gte: monthStart, lt: monthEnd },
        },
      });

      if (!existing) {
        await prisma.transaction.create({
          data: {
            type: "expense",
            description: sub.name,
            amount: sub.amount,
            category: sub.category,
            date: new Date(year, month, sub.dayOfMonth),
            userId: user.id,
          },
        });
        inserted++;
      }
    } catch (err) {
      console.error(`[apply] Failed to process subscription ${sub.id}:`, err);
    }
  }

  return NextResponse.json({ inserted });
}
