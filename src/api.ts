import type { AggregateResponse, CheckResult, HomeResponse, RevealParams, SourceKey } from './types';

const API_BASE = 'https://wcnssyiqitugqfmcbdhe.supabase.co/functions/v1/pan-aggregate';

export async function aggregate(
  q: string,
  sources: SourceKey[],
  pan = 'all',
  page = 1,
  signal?: AbortSignal,
): Promise<AggregateResponse> {
  const params = new URLSearchParams({
    q,
    sources: sources.join(','),
    pan,
    page: String(page),
  });
  const res = await fetch(`${API_BASE}?${params.toString()}`, { signal });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `请求失败 HTTP ${res.status}`);
  return data as AggregateResponse;
}

export async function fetchHome(signal?: AbortSignal): Promise<HomeResponse> {
  const res = await fetch(`${API_BASE}?action=home`, { signal });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `首页数据请求失败 HTTP ${res.status}`);
  return data as HomeResponse;
}

export async function revealLink(params: RevealParams): Promise<{ url: string; pwd: string }> {
  const res = await fetch(`${API_BASE}?action=reveal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || '取链失败，请稍后重试');
  return { url: data.url as string, pwd: (data.pwd as string) || '' };
}

export async function checkLinks(urls: string[]): Promise<CheckResult[]> {
  const res = await fetch(`${API_BASE}?action=check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '检测失败');
  return (data.results || []) as CheckResult[];
}
