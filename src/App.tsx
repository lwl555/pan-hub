import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { aggregate, fetchHome, revealLink } from './api';
import {
  SOURCES,
  SOURCE_COLORS,
  type AggregateResponse,
  type ChannelResult,
  type HomeResponse,
  type HomeTrend,
  type ResultItem,
  type SourceKey,
} from './types';

const ALL_SOURCES: SourceKey[] = SOURCES.map((s) => s.key);
const HISTORY_KEY = 'pan_hub_history';
const PINNED_KEY = 'pan_hub_pinned';
const DISK_ORDER = ['百度网盘', '夸克网盘', '阿里云盘', '迅雷网盘', 'UC网盘', '115网盘', '123云盘', '天翼云盘', '磁力链接', '电驴链接'];

type ViewMode = 'compare' | 'merged';
type SortMode = 'date' | 'dup' | 'source';

function readHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as string[]).slice(0, 8) : [];
  } catch {
    return [];
  }
}

function pushHistory(q: string): string[] {
  const next = [q, ...readHistory().filter((x) => x !== q)].slice(0, 8);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}

function readPinned(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_KEY);
    return raw ? (JSON.parse(raw) as string[]).slice(0, 12) : [];
  } catch { return []; }
}

function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}

function exportCsv(items: ResultItem[], q: string) {
  const head = ['来源', '网盘', '标题', '日期', '提取码', '链接', '备注'];
  const esc = (s: string) => '"' + String(s || '').replace(/"/g, '""') + '"';
  const lines = [head.map(esc).join(',')];
  for (const it of items) {
    lines.push([
      [it.sourceName, ...(it.alsoIn || []).map((s) => SOURCES.find((x) => x.key === s)?.name || s)].join('/'),
      it.diskName,
      it.title,
      it.date,
      it.password,
      it.url || it.detailUrl || '',
      it.note.slice(0, 120),
    ].map(esc).join(','));
  }
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `聚合检索_${q.replace(/[\\/:*?"<>|]/g, '_')}_${items.length}条.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function StatusBadge({ source }: { source: SourceKey }) {
  return <span className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${SOURCE_COLORS[source]}`}>{source === 'cili' ? '科普' : SOURCES.find((s) => s.key === source)?.name}</span>;
}

function ItemRow({ item, busy, onOpen, onCopy }: {
  item: ResultItem;
  busy: boolean;
  onOpen: (item: ResultItem) => void;
  onCopy: (item: ResultItem) => void;
}) {
  const [copied, setCopied] = useState(false);
  const doCopy = () => {
    onCopy(item);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="border-b border-slate-100 px-3 py-2.5 last:border-b-0 hover:bg-slate-50/70">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => {
                if (item.revealable) { e.preventDefault(); onOpen(item); }
              }}
              className="block break-words text-[13px] font-medium leading-snug text-slate-900 hover:text-brand"
            >
              {item.title}
            </a>
          ) : (
            <div className="break-words text-[13px] font-medium leading-snug text-slate-900">{item.title}</div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {item.revealable && (
            <button className="btn !px-2 !py-1 !text-[11px]" disabled={busy} onClick={() => onOpen(item)} title="向觅盘换取真实网盘直链后打开">
              {busy ? '取链中' : '取直链'}
            </button>
          )}
          <button className="btn !px-2 !py-1 !text-[11px]" disabled={busy} onClick={doCopy}>
            {copied ? '已复制' : '复制'}
          </button>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        <StatusBadge source={item.source} />
        {item.alsoIn?.map((s) => <StatusBadge key={s} source={s} />)}
        {item.diskName && <span className="chip">{item.diskName}</span>}
        {item.password && <span className="chip !text-slate-800">提取码 {item.password}</span>}
        {item.date && <span className="tabular-nums">{item.date.slice(0, 10)}</span>}
        {item.user && <span className="truncate max-w-[120px]">来自 {item.user}</span>}
        {(item.dupCount || 0) > 1 && <span className="chip !border-blue-200 !bg-blue-50 !text-blue-700">多通道命中 ×{item.dupCount}</span>}
      </div>
      {item.note && <div className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-slate-500">{item.note}</div>}
    </div>
  );
}

function ChannelPanel({ ch, query, busyId, onOpen, onCopy }: {
  ch: ChannelResult;
  query: string;
  busyId: string | null;
  onOpen: (item: ResultItem) => void;
  onCopy: (item: ResultItem) => void;
}) {
  const meta = SOURCES.find((s) => s.key === ch.source)!;
  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    if (!kw) return ch.items;
    return ch.items.filter((it) => (it.title + ' ' + it.note + ' ' + it.diskName).toLowerCase().includes(kw));
  }, [ch.items, query]);

  return (
    <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-[13px] font-semibold text-slate-900">{ch.name}</span>
          <span className="text-[11px] text-slate-500">
            {ch.status === 'ok' ? `${ch.count} 条 / 共 ${ch.total} 条 · ${ch.elapsed_ms}ms` : '请求失败'}
          </span>
        </div>
        <a href={meta.site} target="_blank" rel="noreferrer" className="shrink-0 text-[11px] text-brand hover:underline">
          原站
        </a>
      </div>
      {ch.status === 'error' ? (
        <div className="px-3 py-6 text-center text-[12px] text-slate-500">
          <div className="text-red-600">{ch.error || '上游不可用'}</div>
          <div className="mt-1 text-[11px] text-slate-400">可在上方通道栏单独重试这一路，不影响其它结果</div>
        </div>
      ) : ch.kind === 'knowledge' && ch.count === 0 ? (
        <div className="px-3 py-6 text-center text-[12px] text-slate-500">
          该站为磁力技术科普站，未检索到匹配词条。
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-3 py-6 text-center text-[12px] text-slate-400">无匹配结果</div>
      ) : (
        <div className="max-h-[640px] overflow-y-auto">
          {filtered.map((it) => (
            <ItemRow
              key={`${it.source}-${it.title}-${it.url || it.date}`}
              item={it}
              busy={busyId === `${it.source}:${it.reveal?.id || it.url}`}
              onOpen={onOpen}
              onCopy={onCopy}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function HomeView({ home, loading, error, refresh, onPickWord, onOpenTrend, onCopyTrend, busyId }: {
  home: HomeResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  onPickWord: (word: string) => void;
  onOpenTrend: (item: ResultItem) => void;
  onCopyTrend: (item: ResultItem) => void;
  busyId: string | null;
}) {
  const trendItems: ResultItem[] = (home?.trending || []).map((t: HomeTrend) => ({
    source: 'mipan',
    sourceName: '觅盘',
    kind: 'pan',
    title: t.title,
    url: t.url,
    detailUrl: null,
    disk: '',
    diskName: t.disk,
    password: '',
    date: t.date,
    note: `热搜词：${t.hotWord}`,
    user: '',
    revealable: t.revealable,
    reveal: t.reveal,
  }));

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-[13px] font-semibold text-slate-900">实时动态</span>
          <span className="text-[11px] text-slate-500">
            {home ? `热搜更新于 ${formatTime(home.hot_updated_at)} · 页面抓取于 ${formatTime(home.fetched_at)}` : '实时拉取中'}
          </span>
        </div>
        <button className="btn !py-1 !text-[11px]" onClick={refresh} disabled={loading}>{loading ? '刷新中…' : '刷新'}</button>
      </div>
      {error && <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</div>}

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[340px_1fr]">
        {/* 真实实时热搜 */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
            <span className="text-[13px] font-semibold text-slate-900">实时热搜词</span>
            <span className="text-[11px] text-slate-500">觅盘真实检索热词 · 点击即搜</span>
          </div>
          <div className="divide-y divide-slate-100">
            {(home?.hotWords || []).map((h) => (
              <button
                key={h.word}
                onClick={() => onPickWord(h.word)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50"
              >
                <span className={`w-5 text-center text-[12px] font-semibold tabular-nums ${h.rank <= 3 ? 'text-brand' : 'text-slate-400'}`}>{h.rank}</span>
                <span className="flex-1 truncate text-[13px] text-slate-800 hover:text-brand">{h.word}</span>
                <span className="text-[11px] text-slate-400">四路搜</span>
              </button>
            ))}
            {!home?.hotWords.length && <div className="px-3 py-8 text-center text-[12px] text-slate-400">{loading ? '加载中…' : '暂无热搜数据'}</div>}
          </div>
        </section>

        {/* 热搜词实时命中的资源 */}
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
            <span className="text-[13px] font-semibold text-slate-900">大家正在搜 · 实时命中资源</span>
            <span className="text-[11px] text-slate-500">按前 3 个热搜词实时检索，含真实入库日期</span>
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            {trendItems.length ? trendItems.map((it) => (
              <ItemRow
                key={`trend-${it.title}-${it.date}`}
                item={it}
                busy={busyId === `mipan:${it.reveal?.id || it.url}`}
                onOpen={onOpenTrend}
                onCopy={onCopyTrend}
              />
            )) : <div className="px-3 py-8 text-center text-[12px] text-slate-400">{loading ? '加载中…' : '暂无实时资源'}</div>}
          </div>
        </section>
      </div>

      {/* 最新收录 */}
      <section className="mt-3 rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
          <span className="text-[13px] font-semibold text-slate-900">最新收录资源</span>
          <span className="text-[11px] text-slate-500">实时抓取自爱搜首页 · 点击打开原站详情页</span>
        </div>
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2 xl:grid-cols-3">
          {(home?.latest || []).map((it, idx) => (
            <a key={`${it.url}-${idx}`} href={it.url} target="_blank" rel="noreferrer" className="flex items-start gap-2 border-b border-slate-100 px-3 py-2 hover:bg-slate-50">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] text-slate-800 hover:text-brand" title={it.title}>{it.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                  {it.category && <span className="chip">{it.category}</span>}
                  {it.disk && <span>{it.disk}</span>}
                </span>
              </span>
            </a>
          ))}
          {!home?.latest.length && <div className="px-3 py-8 text-center text-[12px] text-slate-400">{loading ? '加载中…' : '暂无数据'}</div>}
        </div>
      </section>
      <p className="mt-3 text-[11px] text-slate-400">
        以上均为上游站点真实实时数据，非预置样例；后端缓存 60 秒，点「刷新」可重新抓取。热搜词与资源内容由各站提供，本站仅做聚合展示。
      </p>
    </div>
  );
}

export default function App() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const initialSources = (searchParams.get('sources') || '').split(',').filter((s): s is SourceKey => ALL_SOURCES.includes(s as SourceKey));

  const [input, setInput] = useState(initialQ);
  const [query, setQuery] = useState(initialQ);
  const [selected, setSelected] = useState<SourceKey[]>(initialSources.length ? initialSources : ALL_SOURCES);
  const [data, setData] = useState<AggregateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('compare');
  const [history, setHistory] = useState<string[]>(readHistory);
  const [pinned, setPinned] = useState<string[]>(readPinned);
  const [home, setHome] = useState<HomeResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(false);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [diskFilter, setDiskFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [innerFilter, setInnerFilter] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const revealCache = useRef<Record<string, { url: string; pwd: string }>>({});

  const runSearch = useCallback(async (kw: string, srcs: SourceKey[], targetPage = 1) => {
    const clean = kw.trim();
    if (!clean || srcs.length === 0) return;
    controllerRef.current?.abort();
    const ctl = new AbortController();
    controllerRef.current = ctl;
    setLoading(true);
    setError(null);
    setPage(targetPage);
    setSearchParams({ q: clean, sources: srcs.join(',') });
    try {
      const res = await aggregate(clean, srcs, targetPage, ctl.signal);
      if (!ctl.signal.aborted) {
        setData(res);
        setHistory(pushHistory(clean));
      }
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : '请求失败');
    } finally {
      if (!ctl.signal.aborted) setLoading(false);
    }
  }, [setSearchParams]);

  useEffect(() => {
    if (initialQ) void runSearch(initialQ, initialSources.length ? initialSources : ALL_SOURCES, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadHome = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      setHome(await fetchHome());
    } catch (e) {
      setHomeError(e instanceof Error ? e.message : '实时数据加载失败');
    } finally {
      setHomeLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!query && !initialQ) void loadHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const togglePin = (word: string) => {
    setPinned((prev) => {
      const next = prev.includes(word) ? prev.filter((x) => x !== word) : [...prev, word].slice(0, 12);
      try { localStorage.setItem(PINNED_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const toggleSource = (key: SourceKey) => {
    setSelected((prev) => {
      if (prev.includes(key)) return prev.length === 1 ? prev : prev.filter((x) => x !== key);
      return ALL_SOURCES.filter((s) => prev.includes(s) || s === key);
    });
  };

  const resolveUrl = async (item: ResultItem): Promise<{ url: string; pwd: string }> => {
    if (item.revealable && item.reveal) {
      const key = item.reveal.id;
      if (revealCache.current[key]) return revealCache.current[key];
      const got = await revealLink(item.reveal);
      revealCache.current[key] = got;
      return got;
    }
    return { url: item.url || item.detailUrl || '', pwd: item.password };
  };

  const handleOpen = async (item: ResultItem) => {
    const id = `${item.source}:${item.reveal?.id || item.url}`;
    setBusyId(id);
    try {
      const { url, pwd } = await resolveUrl(item);
      if (pwd) {
        try { await navigator.clipboard.writeText(pwd); setToast('提取码已复制，打开链接后粘贴'); setTimeout(() => setToast(null), 2500); } catch { /* ignore */ }
      }
      if (url) window.open(url, '_blank', 'noopener');
    } catch (e) {
      setToast(e instanceof Error ? e.message : '取链失败');
      setTimeout(() => setToast(null), 2500);
      if (item.url) window.open(item.url, '_blank', 'noopener');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopy = async (item: ResultItem) => {
    const id = `${item.source}:${item.reveal?.id || item.url}`;
    setBusyId(id);
    try {
      const { url, pwd } = await resolveUrl(item);
      const text = [url, pwd ? `提取码: ${pwd}` : ''].filter(Boolean).join('  ');
      if (!text) throw new Error('该条目没有可复制的链接');
      await navigator.clipboard.writeText(text);
      setToast('链接已复制');
      setTimeout(() => setToast(null), 1800);
    } catch (e) {
      setToast(e instanceof Error ? e.message : '复制失败');
      setTimeout(() => setToast(null), 2500);
    } finally {
      setBusyId(null);
    }
  };

  const disks = useMemo(() => {
    const set = new Set<string>();
    (data?.merged || []).forEach((it) => { if (it.diskName) set.add(it.diskName); });
    return [...set].sort((a, b) => {
      const ia = DISK_ORDER.indexOf(a), ib = DISK_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }, [data]);

  const mergedFiltered = useMemo(() => {
    const kw = innerFilter.trim().toLowerCase();
    let list = (data?.merged || []).filter((it) => {
      if (diskFilter && it.diskName !== diskFilter) return false;
      if (sourceFilter) {
        const all = [it.source, ...(it.alsoIn || [])];
        if (!all.includes(sourceFilter as SourceKey)) return false;
      }
      if (kw && !(it.title + ' ' + it.note + ' ' + it.diskName + ' ' + it.user).toLowerCase().includes(kw)) return false;
      return true;
    });
    if (sortMode === 'dup') list = [...list].sort((a, b) => (b.dupCount || 1) - (a.dupCount || 1) || (b.date || '').localeCompare(a.date || ''));
    else if (sortMode === 'source') list = [...list].sort((a, b) => a.source.localeCompare(b.source) || (b.date || '').localeCompare(a.date || ''));
    return list;
  }, [data, diskFilter, sourceFilter, innerFilter, sortMode]);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-3">
          <div className="flex items-baseline gap-3">
            <h1 className="text-[17px] font-semibold tracking-tight text-slate-900">聚合检索台</h1>
            <span className="text-[12px] text-slate-500">一次输入 · 四路并发对照</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="chip">React + Supabase Edge Function</span>
            <a href="#/?q=DHT" className="text-brand hover:underline">示例：DHT</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 py-5">
        <form
          onSubmit={(e) => { e.preventDefault(); void runSearch(input, selected, 1); }}
          className="flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入关键词，同时检索全盘搜索 / 觅盘 / 爱搜 / 磁力科普站"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <button type="submit" className="btn-primary min-w-[100px]" disabled={loading || !input.trim()}>
            {loading ? '检索中…' : '并发检索'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px]">
          <span className="text-slate-500">检索通道</span>
          {SOURCES.map((s) => {
            const on = selected.includes(s.key);
            return (
              <label
                key={s.key}
                title={s.desc}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 transition-colors ${
                  on ? 'border-brand/40 bg-brand-light text-brand' : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <input type="checkbox" checked={on} onChange={() => toggleSource(s.key)} className="h-3.5 w-3.5 accent-[#1d4ed8]" />
                <span className="font-medium">{s.name}</span>
              </label>
            );
          })}
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {pinned.length > 0 && (
              <>
                <span className="text-slate-400">常用</span>
                {pinned.map((h) => (
                  <span key={h} className="chip !border-brand/30 !bg-brand-light !text-brand">
                    <button onClick={() => { setInput(h); void runSearch(h, selected, 1); }}>{h}</button>
                    <button title="取消置顶" onClick={() => togglePin(h)} className="ml-0.5 text-brand/60 hover:text-brand">×</button>
                  </span>
                ))}
              </>
            )}
            {history.length > 0 && (
              <>
                <span className="text-slate-400">最近</span>
                {history.map((h) => (
                  <span key={h} className="chip group">
                    <button onClick={() => { setInput(h); void runSearch(h, selected, 1); }} className="hover:text-brand">{h}</button>
                    <button title="置顶为常用词" onClick={() => togglePin(h)} className="ml-0.5 text-slate-400 hover:text-brand">钉</button>
                  </span>
                ))}
              </>
            )}
          </div>
        </div>

        {loading && <div className="mt-4 h-0.5 w-full overflow-hidden rounded bg-slate-100"><div className="h-full w-1/3 animate-pulse bg-brand" /></div>}
        {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</div>}

        {!query && (
          <HomeView
            home={home}
            loading={homeLoading}
            error={homeError}
            refresh={() => void loadHome()}
            onPickWord={(word) => { setInput(word); void runSearch(word, selected, 1); }}
            onOpenTrend={handleOpen}
            onCopyTrend={handleCopy}
            busyId={busyId}
          />
        )}

        {data && query && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-lg border border-slate-300 p-0.5">
                  <button
                    onClick={() => setView('compare')}
                    className={`rounded-md px-3 py-1 text-[12px] font-medium ${view === 'compare' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    四路对照
                  </button>
                  <button
                    onClick={() => setView('merged')}
                    className={`rounded-md px-3 py-1 text-[12px] font-medium ${view === 'merged' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                  >
                    汇总去重
                  </button>
                </div>
                <span className="text-[12px] text-slate-500">
                  「{data.q}」 · 原始 {data.summary.total} 条 · 去重后 {data.summary.mergedTotal} 条 · 成功 {data.summary.okChannels}/{data.summary.channelTotal} 路 · 最慢 {data.summary.elapsed_ms}ms
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={diskFilter} onChange={(e) => setDiskFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                  <option value="">全部网盘</option>
                  {disks.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                {view === 'merged' && (
                  <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                    <option value="">全部来源</option>
                    {SOURCES.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                  </select>
                )}
                <select value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                  <option value="date">按日期排序</option>
                  <option value="dup">按多通道命中</option>
                  <option value="source">按来源分组</option>
                </select>
                <input
                  value={innerFilter}
                  onChange={(e) => setInnerFilter(e.target.value)}
                  placeholder="结果内筛选"
                  className="w-32 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[12px] focus:border-brand focus:outline-none"
                />
                <button className="btn !py-1.5 !text-[12px]" onClick={() => exportCsv(view === 'merged' ? mergedFiltered : data.channels.flatMap((c) => c.items), data.q)}>
                  导出 CSV
                </button>
                <button className="btn !py-1.5 !text-[12px]" onClick={() => { setQuery(''); setData(null); setError(null); setSearchParams({}); }}>
                  实时动态
                </button>
              </div>
            </div>

            {/* 通道状态条 */}
            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {data.channels.map((ch) => {
                const meta = SOURCES.find((s) => s.key === ch.source)!;
                return (
                  <div key={ch.source} className={`rounded-lg border px-3 py-2 ${ch.status === 'error' ? 'border-red-200 bg-red-50/40' : 'border-slate-200 bg-white'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${ch.status === 'error' ? 'bg-red-500' : 'bg-emerald-500'}`} />
                        <span className="text-[12.5px] font-semibold text-slate-800">{ch.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <a href={meta.site} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-brand">原站</a>
                        {ch.status === 'error' && (
                          <button onClick={() => void runSearch(data.q, [ch.source], page)} className="font-medium text-brand hover:underline">重试</button>
                        )}
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {ch.status === 'error' ? (
                        <span className="text-red-600">{ch.error}</span>
                      ) : (
                        <span className="tabular-nums">{ch.count} 条 / 共 {ch.total} 条 · {ch.elapsed_ms}ms · {ch.kind === 'knowledge' ? '站内科普检索' : '网盘资源'}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 结果区 */}
            {view === 'compare' ? (
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                {data.channels.map((ch) => (
                  <ChannelPanel key={ch.source} ch={ch} query={innerFilter} busyId={busyId} onOpen={handleOpen} onCopy={handleCopy} />
                ))}
              </div>
            ) : (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-500">
                  <span>去重汇总（{mergedFiltered.length} 条）</span>
                  <span>按标题或直链归一化合并，多通道命中会标注</span>
                </div>
                {mergedFiltered.length === 0 ? (
                  <div className="px-3 py-10 text-center text-[12px] text-slate-400">无匹配结果</div>
                ) : (
                  <div className="max-h-[900px] overflow-y-auto">
                    {mergedFiltered.map((it) => (
                      <ItemRow
                        key={`${it.source}-${it.title}-${it.url || it.date}`}
                        item={it}
                        busy={busyId === `${it.source}:${it.reveal?.id || it.url}`}
                        onOpen={handleOpen}
                        onCopy={handleCopy}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            <footer className="mt-6 border-t border-slate-200 pt-3 text-[11px] text-slate-400">
              四路并发查询，结果来自各站公开接口；磁力科普站仅检索站内技术词条，不提供网盘资源。觅盘直链按需从上游换取，可能受其频率限制。
            </footer>
          </>
        )}
      </main>
      {toast && <div className="fixed bottom-5 right-5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-2 text-[12px] text-white shadow-sm">{toast}</div>}
    </div>
  );
}
