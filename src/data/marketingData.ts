export type MarketingSource = 'newsletter' | 'signup';

export async function subscribeToMarketing(params: {
  email: string;
  source: MarketingSource;
  consent: boolean;
  website?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/subscribe-marketing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: params.email.trim().toLowerCase(),
        source: params.source,
        consent: params.consent,
        ...(params.website ? { website: params.website } : {}),
      }),
    });

    if (res.ok) {
      return { ok: true };
    }

    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    return {
      ok: false,
      error:
        typeof data?.error === 'string' && data.error.trim().length > 0
          ? data.error
          : 'Unable to subscribe right now. Please try again.',
    };
  } catch {
    return {
      ok: false,
      error: 'Network error. Please try again.',
    };
  }
}
