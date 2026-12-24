import type { PlanInterval, UserPlan, UserProfile } from '../types/journal';

export const FREE_MAX_ACTIVE_ACCOUNTS = 1;
export const PRO_DISCOUNT_PERCENT = 65;

export interface PlanPricing {
  id: UserPlan;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  yearlyPriceUsd: number;
  originalMonthlyPriceUsd: number;
  originalYearlyPriceUsd: number;
  yearlyMonthlyEquivalentUsd: number;
}

export const PLAN_PRICING: Record<UserPlan, PlanPricing> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'For trying things out',
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    originalMonthlyPriceUsd: 0,
    originalYearlyPriceUsd: 0,
    yearlyMonthlyEquivalentUsd: 0,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'For running and exporting',
    monthlyPriceUsd: 6.65,
    yearlyPriceUsd: 66.5,
    originalMonthlyPriceUsd: 19,
    originalYearlyPriceUsd: 190,
    yearlyMonthlyEquivalentUsd: 5.54,
  },
};

export function formatUsdPrice(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export function isTrustedPassimPayUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return host === 'passimpay.io' || host.endsWith('.passimpay.io');
}

export function getEffectiveUserPlan(profile: UserProfile | null | undefined): UserPlan {
  if (!profile || profile.plan !== 'pro') return 'free';
  if (profile.planExpiresAt) {
    const expiresMs = Date.parse(profile.planExpiresAt);
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return 'free';
    }
  }
  return 'pro';
}

const ADMIN_EMAIL = 'admin@axivon.cfd';

export function hasProAccess(
  profile: UserProfile | null | undefined,
  email?: string | null
): boolean {
  if ((email ?? '').trim().toLowerCase() === ADMIN_EMAIL) return true;
  return getEffectiveUserPlan(profile) === 'pro';
}

export function canCreateActiveAccount(
  profile: UserProfile | null | undefined,
  currentActiveAccountCount: number
): boolean {
  const plan = getEffectiveUserPlan(profile);
  if (plan === 'pro') return true;
  return currentActiveAccountCount < FREE_MAX_ACTIVE_ACCOUNTS;
}

export function getPlanAmountUsd(plan: 'pro', interval: PlanInterval): number {
  return interval === 'yearly' ? PLAN_PRICING[plan].yearlyPriceUsd : PLAN_PRICING[plan].monthlyPriceUsd;
}
