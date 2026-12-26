import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { aggregate, checkLinks, fetchHome, revealLink } from './api';
import GuideView from './GuideView';
import {
  PAN_TYPES,
  SOURCES,
  SOURCE_COLORS,
  type AggregateResponse,
  type ChannelResult,
  type CheckResult,
  type HomeResponse,
  type HomeTrend,
  type ResultItem,
  type SourceKey,
} from './types';

const ALL_SOURCES: SourceKey[] = SOURCES.map((s) => s.key);
const HISTORY_KEY = 'pan_hub_history';
const PINNED_KEY = 'pan_hub_pinned';
const FAV_KEY = 'pan_hub_favs';
const DISK_ORDER = ['百度网盘', '夸克网盘', '阿里云盘', '迅雷网盘', 'UC网盘', '115网盘', '123云盘', '天翼云盘', '磁力链接', '电驴链接'];

type ViewMode = 'compare' | 'merged' | 'disk' | 'favs';
type SortMode = 'date' | 'dup' | 'source';
type DateFilter = 'all' | 'today' | '7d' | '30d';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}
function formatTime(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}
function itemKey(it: ResultItem): string {
  return `${it.source}:${it.reveal?.id || it.url || it.detailUrl || it.title}`;
}
function dateAgeDays(date: string): number | null {
  const m = (date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const day = new Date(+m[1], +m[2] - 1, +m[3]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today.getTime() - day.getTime()) / 86400000);
}
function exportCsv(items: ResultItem[], name: string) {
  const head = ['来源', '网盘', '标题', '日期', '提取码', '链接', '备注'];
  const esc = (s: string) => '"' + String(s || '').replace(/"/g, '""') + '"';
  const lines = [head.map(esc).join(',')];
  for (const it of items) {
    lines.push([
      [it.sourceName, ...(it.alsoIn || []).map((s) => SOURCES.find((x) => x.key === s)?.name || s)].join('/'),
      it.diskName, it.title, it.date, it.password, it.url || it.detailUrl || '', it.note.slice(0, 120),
    ].map(esc).join(','));
  }
  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `聚合检索_${name.replace(/[\\/:*?"<>|]/g, '_')}_${items.length}条.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function StatusBadge({ source }: { source: SourceKey }) {
  return <span className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${SOURCE_COLORS[source]}`}>{source === 'cili' ? '科普' : SOURCES.find((s) => s.key === source)?.name}</span>;
}

function CheckBadge({ check }: { check?: CheckResult }) {
  if (!check) return null;
  const cls = check.state === 'ok'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : check.state === 'dead'
      ? 'border-red-200 bg-red-50 text-red-700'
      : check.state === 'login'
        ? 'border-slate-200 bg-slate-100 text-slate-600'
        : 'border-amber-200 bg-amber-50 text-amber-700';
  return <span className={`chip ${cls}`} title={check.label}>{check.label}</span>;
}

function ItemRow({ item, busy, check, faved, onOpen, onCopy, onFav }: {
  item: ResultItem;
  busy: boolean;
  check?: CheckResult;
  faved: boolean;
  onOpen: (item: ResultItem) => void;
  onCopy: (item: ResultItem) => void;
  onFav: (item: ResultItem) => void;
}) {
  const [copied, setCopied] = useState(false);
  const doCopy = () => { onCopy(item); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <div className="border-b border-slate-100 px-3 py-2.5 last:border-b-0 hover:bg-slate-50/70">
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
        <div className="min-w-0 flex-1 basis-[220px]">
          {item.url ? (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => { if (item.revealable) { e.preventDefault(); onOpen(item); } }}
              className={`block break-words text-[13px] font-medium leading-snug hover:text-brand ${check?.state === 'dead' ? 'text-red-600 line-through' : 'text-slate-900'}`}
            >
              {item.title}
            </a>
          ) : (
            <div className="break-words text-[13px] font-medium leading-snug text-slate-900">{item.title}</div>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {item.revealable && (
            <button className="btn !px-2 !py-1 !text-[11px]" disabled={busy} onClick={() => onOpen(item)} title="向觅盘换取真实网盘直链后打开">
              {busy ? '取链中' : '取直链'}
            </button>
          )}
          <button className="btn !px-2 !py-1 !text-[11px]" disabled={busy} onClick={doCopy}>{copied ? '已复制' : '复制'}</button>
          <button className={`btn !px-2 !py-1 !text-[11px] ${faved ? '!border-brand/40 !bg-brand-light !text-brand' : ''}`} onClick={() => onFav(item)} title="存入本地收藏夹">
            {faved ? '已收藏' : '收藏'}
          </button>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
        <StatusBadge source={item.source} />
        {item.alsoIn?.map((s) => <StatusBadge key={s} source={s} />)}
        {item.diskName && <span className="chip">{item.diskName}</span>}
        {item.password && <span className="chip !text-slate-800">提取码 {item.password}</span>}
        {item.date && <span className="tabular-nums">{item.date.slice(0, 10)}</span>}
        {item.user && <span className="max-w-[120px] truncate">来自 {item.user}</span>}
        {(item.dupCount || 0) > 1 && <span className="chip !border-blue-200 !bg-blue-50 !text-blue-700">多通道命中 ×{item.dupCount}</span>}
        <CheckBadge check={check} />
      </div>
      {item.note && <div className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-slate-500">{item.note}</div>}
    </div>
  );
}

function ChannelPanel({ ch, query, busyId, checkMap, favKeys, onOpen, onCopy, onFav }: {
  ch: ChannelResult;
  query: string;
  busyId: string | null;
  checkMap: Record<string, CheckResult>;
  favKeys: Set<string>;
  onOpen: (item: ResultItem) => void;
  onCopy: (item: ResultItem) => void;
  onFav: (item: ResultItem) => void;
}) {
  const meta = SOURCES.find((s) => s.key === ch.source)!;
  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return kw ? ch.items.filter((it) => (it.title + ' ' + it.note + ' ' + it.diskName).toLowerCase().includes(kw)) : ch.items;
  }, [ch.items, query]);

  return (
    <section className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="text-[13px] font-semibold text-slate-900">{ch.name}</span>
          <span className="truncate text-[11px] text-slate-500">
            {ch.status === 'ok' ? `${ch.count} 条 / 共 ${ch.total} 条 · ${ch.elapsed_ms}ms${ch.note ? ' · ' + ch.note : ''}` : '请求失败'}
          </span>
        </div>
        <a href={meta.site} target="_blank" rel="noreferrer" className="shrink-0 text-[11px] text-brand hover:underline">原站</a>
      </div>
      {ch.status === 'error' ? (
        <div className="px-3 py-6 text-center text-[12px] text-slate-500">
          <div className="text-red-600">{ch.error || '上游不可用'}</div>
          <div className="mt-1 text-[11px] text-slate-400">可在上方通道栏单独重试这一路，不影响其它结果</div>
        </div>
      ) : ch.count === 0 ? (
        <div className="px-3 py-6 text-center text-[12px] text-slate-400">
          {ch.note || (ch.kind === 'knowledge' ? '该站为磁力技术科普站，未检索到匹配词条。' : '无匹配结果')}
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-3 py-6 text-center text-[12px] text-slate-400">无匹配结果</div>
      ) : (
        <div className="max-h-[640px] overflow-y-auto">
          {filtered.map((it) => (
            <ItemRow key={itemKey(it)} item={it} busy={busyId === itemKey(it)} check={checkMap[it.url || '']} faved={favKeys.has(itemKey(it))} onOpen={onOpen} onCopy={onCopy} onFav={onFav} />
          ))}
        </div>
      )}
    </section>
  );
}

function HomeView({ home, loading, error, refresh, onPickWord, onOpenTrend, onCopyTrend, busyId, favKeys, onFav, onOpenGuide }: {
  home: HomeResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  onPickWord: (word: string) => void;
  onOpenTrend: (item: ResultItem) => void;
  onCopyTrend: (item: ResultItem) => void;
  busyId: string | null;
  favKeys: Set<string>;
  onFav: (item: ResultItem) => void;
  onOpenGuide: () => void;
}) {
  const trendItems: ResultItem[] = (home?.trending || []).map((t: HomeTrend) => ({
    source: 'mipan', sourceName: '觅盘', kind: 'pan',
    title: t.title, url: t.url, detailUrl: null, disk: '',
    diskName: t.disk, password: '', date: t.date,
    note: `热搜词：${t.hotWord}`, user: '', revealable: t.revealable, reveal: t.reveal,
  }));

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-[13px] font-semibold text-slate-900">实时动态</span>
          <span className="text-[11px] text-slate-500">
            {home ? `热搜更新于 ${formatTime(home.hot_updated_at)} · 页面抓取于 ${formatTime(home.fetched_at)}` : '实时拉取中'}
          </span>
          {home?.indexStats && (
            <span className="chip !border-slate-200 !bg-white tabular-nums">
              索引库 {home.indexStats.total.toLocaleString()} 条 · 今日新增 {home.indexStats.today.toLocaleString()} 条
              {home.indexStats.validRate ? ` · 有效率 ${home.indexStats.validRate}` : ''}
            </span>
          )}
          {home?.pansuStats && (
            <span className="chip !border-slate-200 !bg-white tabular-nums">
              盘枢有效分享 {home.pansuStats.shares.toLocaleString()} 条 · 今日新增 {home.pansuStats.todayAdded.toLocaleString()} 条
            </span>
          )}
        </div>
        <button className="btn !py-1 !text-[11px]" onClick={refresh} disabled={loading}>{loading ? '刷新中…' : '刷新'}</button>
      </div>
      {error && <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">{error}</div>}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-slate-900">网盘拉新推荐 · 知识区</div>
          <div className="mt-0.5 text-[11.5px] text-slate-500">2026 年 12 月核对：夸克 / 百度 / UC / 迅雷 / 115 / 123 / 阿里云盘政策、入口与合规红线</div>
        </div>
        <button className="btn !py-1 !text-[11px] shrink-0" onClick={onOpenGuide}>查看拉新知识 →</button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[320px_1fr]">
        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
            <span className="text-[13px] font-semibold text-slate-900">实时热搜词</span>
            <span className="text-[11px] text-slate-500">真实检索热词 · 点击即搜</span>
          </div>
          <div className="divide-y divide-slate-100">
            {(home?.hotWords || []).map((h) => (
              <button key={h.word} onClick={() => onPickWord(h.word)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50">
                <span className={`w-5 text-center text-[12px] font-semibold tabular-nums ${h.rank <= 3 ? 'text-brand' : 'text-slate-400'}`}>{h.rank}</span>
                <span className="flex-1 truncate text-[13px] text-slate-800 hover:text-brand">{h.word}</span>
                <span className="text-[11px] text-slate-400">并发搜</span>
              </button>
            ))}
            {!home?.hotWords.length && <div className="px-3 py-8 text-center text-[12px] text-slate-400">{loading ? '加载中…' : '暂无热搜数据'}</div>}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
            <span className="text-[13px] font-semibold text-slate-900">大家正在搜 · 实时命中资源</span>
            <span className="hidden text-[11px] text-slate-500 sm:inline">按前 3 个热搜词实时检索，含真实入库日期</span>
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            {trendItems.length ? trendItems.map((it) => (
              <ItemRow key={itemKey(it)} item={it} busy={busyId === itemKey(it)} faved={favKeys.has(itemKey(it))} onOpen={onOpenTrend} onCopy={onCopyTrend} onFav={onFav} />
            )) : <div className="px-3 py-8 text-center text-[12px] text-slate-400">{loading ? '加载中…' : '暂无实时资源'}</div>}
          </div>
        </section>
      </div>

      <section className="mt-3 rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
          <span className="text-[13px] font-semibold text-slate-900">最新收录资源</span>
          <span className="hidden text-[11px] text-slate-500 sm:inline">实时抓取自爱搜首页 · 点击打开原站详情页</span>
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
      <p className="mt-3 text-[11px] text-slate-400">以上均为上游站点真实实时数据，非预置样例；后端缓存 60 秒，点「刷新」可重新抓取。</p>
    </div>
  );
}

export default function App() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const initialPan = searchParams.get('pan') || 'all';
  const initialSources = (searchParams.get('sources') || '').split(',').filter((s): s is SourceKey => ALL_SOURCES.includes(s as SourceKey));

  const [input, setInput] = useState(initialQ);
  const [query, setQuery] = useState(initialQ);
  const [pan, setPan] = useState(initialPan);
  const [selected, setSelected] = useState<SourceKey[]>(initialSources.length ? initialSources : ALL_SOURCES);
  const [data, setData] = useState<AggregateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('compare');
  const [showGuide, setShowGuide] = useState(false);
  const [home, setHome] = useState<HomeResponse | null>(null);
  const [homeLoading, setHomeLoading] = useState(false);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>(() => readJson<string[]>(HISTORY_KEY, []));
  const [pinned, setPinned] = useState<string[]>(() => readJson<string[]>(PINNED_KEY, []));
  const [favs, setFavs] = useState<ResultItem[]>(() => readJson<ResultItem[]>(FAV_KEY, []));
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [diskFilter, setDiskFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [innerFilter, setInnerFilter] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [onlyValid, setOnlyValid] = useState(false);
  const [checkMap, setCheckMap] = useState<Record<string, CheckResult>>({});
  const [checking, setChecking] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const revealCache = useRef<Record<string, { url: string; pwd: string }>>({});
  const favKeys = useMemo(() => new Set(favs.map(itemKey)), [favs]);

  const notify = (msg: string, ms = 2200) => { setToast(msg); setTimeout(() => setToast(null), ms); };

  const runSearch = useCallback(async (kw: string, srcs: SourceKey[], panVal: string, targetPage = 1) => {
    const clean = kw.trim();
    if (!clean || srcs.length === 0) return;
    controllerRef.current?.abort();
    const ctl = new AbortController();
    controllerRef.current = ctl;
    setLoading(true);
    setError(null);
    setShowGuide(false);
    setQuery(clean);
    setPan(panVal);
    setCheckMap({});
    setOnlyValid(false);
    setView((v) => (v === 'favs' ? 'compare' : v));
    setSearchParams({ q: clean, sources: srcs.join(','), pan: panVal });
    try {
      const res = await aggregate(clean, srcs, panVal, targetPage, ctl.signal);
      if (!ctl.signal.aborted) {
        setData(res);
        const next = [clean, ...history.filter((x) => x !== clean)].slice(0, 8);
        setHistory(next);
        writeJson(HISTORY_KEY, next);
      }
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : '请求失败');
    } finally {
      if (!ctl.signal.aborted) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setSearchParams]);

  useEffect(() => {
    if (initialQ) void runSearch(initialQ, initialSources.length ? initialSources : ALL_SOURCES, initialPan, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadHome = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try { setHome(await fetchHome()); }
    catch (e) { setHomeError(e instanceof Error ? e.message : '实时数据加载失败'); }
    finally { setHomeLoading(false); }
  }, []);

  useEffect(() => { if (!query && !initialQ) void loadHome(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [query]);

  const toggleSource = (key: SourceKey) => {
    setSelected((prev) => {
      if (prev.includes(key)) return prev.length === 1 ? prev : prev.filter((x) => x !== key);
      return ALL_SOURCES.filter((s) => prev.includes(s) || s === key);
    });
  };
  const togglePin = (word: string) => {
    setPinned((prev) => {
      const next = prev.includes(word) ? prev.filter((x) => x !== word) : [...prev, word].slice(0, 12);
      writeJson(PINNED_KEY, next);
      return next;
    });
  };
  const toggleFav = (item: ResultItem) => {
    setFavs((prev) => {
      const key = itemKey(item);
      const exists = prev.some((x) => itemKey(x) === key);
      const next = exists ? prev.filter((x) => itemKey(x) !== key) : [item, ...prev].slice(0, 100);
      writeJson(FAV_KEY, next);
      notify(exists ? '已取消收藏' : '已存入收藏夹');
      return next;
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
    setBusyId(itemKey(item));
    try {
      const { url, pwd } = await resolveUrl(item);
      if (pwd) {
        try { await navigator.clipboard.writeText(pwd); notify('提取码已复制，打开链接后粘贴', 2500); } catch { /* ignore */ }
      }
      if (url) window.open(url, '_blank', 'noopener');
    } catch (e) {
      notify(e instanceof Error ? e.message : '取链失败');
      if (item.url) window.open(item.url, '_blank', 'noopener');
    } finally { setBusyId(null); }
  };
  const handleCopy = async (item: ResultItem) => {
    setBusyId(itemKey(item));
    try {
      const { url, pwd } = await resolveUrl(item);
      const text = [url, pwd ? `提取码: ${pwd}` : ''].filter(Boolean).join('  ');
      if (!text) throw new Error('该条目没有可复制的链接');
      await navigator.clipboard.writeText(text);
      notify('链接已复制');
    } catch (e) { notify(e instanceof Error ? e.message : '复制失败'); }
    finally { setBusyId(null); }
  };

  const runCheck = async (items: ResultItem[]) => {
    const targets = items.filter((it) => !it.revealable && it.url && !/^(magnet:|ed2k:)/i.test(it.url));
    if (!targets.length) { notify('当前结果没有可直接探测的网盘链接'); return; }
    setChecking(true);
    try {
      const urls = [...new Set(targets.map((it) => it.url as string))].slice(0, 36);
      for (let i = 0; i < urls.length; i += 12) {
        const res = await checkLinks(urls.slice(i, i + 12));
        setCheckMap((prev) => {
          const next = { ...prev };
          for (const r of res) next[r.url] = r;
          return next;
        });
      }
      notify(`已检测 ${Math.min(urls.length, 36)} 条链接`);
    } catch (e) { notify(e instanceof Error ? e.message : '检测失败'); }
    finally { setChecking(false); }
  };

  const disks = useMemo(() => {
    const set = new Set<string>();
    (data?.merged || []).forEach((it) => { if (it.diskName) set.add(it.diskName); });
    return [...set].sort((a, b) => {
      const ia = DISK_ORDER.indexOf(a), ib = DISK_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }, [data]);

  const applyFilters = useCallback((list: ResultItem[]) => {
    const kw = innerFilter.trim().toLowerCase();
    let out = list.filter((it) => {
      if (diskFilter && it.diskName !== diskFilter) return false;
      if (sourceFilter && ![it.source, ...(it.alsoIn || [])].includes(sourceFilter as SourceKey)) return false;
      if (kw && !(it.title + ' ' + it.note + ' ' + it.diskName + ' ' + it.user).toLowerCase().includes(kw)) return false;
      if (dateFilter !== 'all') {
        const age = dateAgeDays(it.date);
        if (age === null) return false;
        if (dateFilter === 'today' && age !== 0) return false;
        if (dateFilter === '7d' && (age < 0 || age > 7)) return false;
        if (dateFilter === '30d' && (age < 0 || age > 30)) return false;
      }
      if (onlyValid) {
        const ck = checkMap[it.url || ''];
        if (!ck || ck.state !== 'ok') return false;
      }
      return true;
    });
    if (sortMode === 'dup') out = [...out].sort((a, b) => (b.dupCount || 1) - (a.dupCount || 1) || (b.date || '').localeCompare(a.date || ''));
    else if (sortMode === 'source') out = [...out].sort((a, b) => a.source.localeCompare(b.source) || (b.date || '').localeCompare(a.date || ''));
    return out;
  }, [diskFilter, sourceFilter, innerFilter, dateFilter, onlyValid, checkMap, sortMode]);

  const mergedFiltered = useMemo(() => applyFilters(data?.merged || []), [applyFilters, data]);
  const diskGroups = useMemo(() => {
    const map = new Map<string, ResultItem[]>();
    for (const it of mergedFiltered) {
      const k = it.diskName || '未标注网盘';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(it);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [mergedFiltered]);
  const allVisibleItems = useMemo(() => (view === 'merged' || view === 'disk' ? mergedFiltered : (data?.channels || []).flatMap((c) => c.items)), [view, mergedFiltered, data]);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[16px] font-semibold tracking-tight text-slate-900 sm:text-[17px]">聚合检索台</h1>
            <span className="text-[12px] text-slate-500">一次输入 · 多路并发对照</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="chip hidden sm:inline-block">React + Supabase Edge Function</span>
            <button onClick={() => setShowGuide((v) => !v)} className={`rounded-md border px-2 py-1 font-medium ${showGuide ? 'border-brand bg-brand text-white' : 'border-slate-200 text-brand hover:border-brand/40'}`}>
              {showGuide ? '返回检索' : '网盘拉新'}
            </button>
            <a href="#/?q=DHT" className="text-brand hover:underline">示例</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-4 sm:px-5 sm:py-5">
        <form onSubmit={(e) => { e.preventDefault(); void runSearch(input, selected, pan, 1); }} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入关键词，同时检索全盘 / 觅盘 / 爱搜 / PanSou / 盘枢 / 小云 / 蜂吧"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand"
          />
          <button type="submit" className="btn-primary min-w-[100px] sm:min-w-[112px]" disabled={loading || !input.trim()}>
            {loading ? '检索中…' : '并发检索'}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px]">
          <span className="text-slate-500">检索通道</span>
          {SOURCES.map((s) => {
            const on = selected.includes(s.key);
            return (
              <label key={s.key} title={s.desc} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 transition-colors ${on ? 'border-brand/40 bg-brand-light text-brand' : 'border-slate-200 bg-white text-slate-400'}`}>
                <input type="checkbox" checked={on} onChange={() => toggleSource(s.key)} className="h-3.5 w-3.5 accent-[#1d4ed8]" />
                <span className="font-medium">{s.name}</span>
              </label>
            );
          })}
          <div className="ml-auto flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
            {pinned.length > 0 && (
              <>
                <span className="text-slate-400">常用</span>
                {pinned.map((h) => (
                  <span key={h} className="chip !border-brand/30 !bg-brand-light !text-brand">
                    <button onClick={() => { setInput(h); void runSearch(h, selected, pan, 1); }}>{h}</button>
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
                    <button onClick={() => { setInput(h); void runSearch(h, selected, pan, 1); }} className="hover:text-brand">{h}</button>
                    <button title="置顶为常用词" onClick={() => togglePin(h)} className="ml-0.5 text-slate-400 hover:text-brand">钉</button>
                  </span>
                ))}
              </>
            )}
          </div>
        </div>

        {/* 网盘类型筛选（后端真实下发到各通道） */}
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2">
          <span className="shrink-0 pt-1 text-[12px] font-medium text-slate-600">网盘类型</span>
          <div className="flex flex-1 flex-wrap items-center gap-1.5 sm:flex-nowrap sm:overflow-x-auto sm:whitespace-nowrap sm:pb-0.5">
            {PAN_TYPES.map((p) => (
              <button
                key={p.key}
                onClick={() => {
                  setPan(p.key);
                  if (query) void runSearch(query, selected, p.key, 1);
                }}
                className={`shrink-0 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  pan === p.key ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-brand'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {loading && <div className="mt-3 h-0.5 w-full overflow-hidden rounded bg-slate-100"><div className="h-full w-1/3 animate-pulse bg-brand" /></div>}
        {error && <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</div>}

        {showGuide && <GuideView onBack={() => setShowGuide(false)} />}

        {!showGuide && !query && (
          <HomeView
            home={home} loading={homeLoading} error={homeError} refresh={() => void loadHome()}
            onPickWord={(word) => { setInput(word); void runSearch(word, selected, pan, 1); }}
            onOpenTrend={handleOpen} onCopyTrend={handleCopy} onFav={toggleFav} busyId={busyId} favKeys={favKeys}
            onOpenGuide={() => setShowGuide(true)}
          />
        )}

        {!showGuide && data && query && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-300 p-0.5">
                  {([['compare', '多路对照'], ['merged', '汇总去重'], ['disk', '网盘分组'], ['favs', `收藏夹 ${favs.length}`]] as [ViewMode, string][]).map(([k, label]) => (
                    <button key={k} onClick={() => setView(k)} className={`rounded-md px-2.5 py-1 text-[12px] font-medium sm:px-3 ${view === k ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-[12px] text-slate-500">
                  「{data.q}」· {PAN_TYPES.find((p) => p.key === data.pan)?.label || '全部'} · 原始 {data.summary.total} 条 · 去重后 {data.summary.mergedTotal} 条 · 成功 {data.summary.okChannels}/{data.summary.channelTotal} 路 · 最慢 {data.summary.elapsed_ms}ms
                </span>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as DateFilter)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                  <option value="all">全部时间</option>
                  <option value="today">只要今天</option>
                  <option value="7d">近 7 天</option>
                  <option value="30d">近 30 天</option>
                </select>
                <select value={diskFilter} onChange={(e) => setDiskFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                  <option value="">全部网盘</option>
                  {disks.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
                {view === 'merged' || view === 'disk' ? (
                  <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                    <option value="">全部来源</option>
                    {SOURCES.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                  </select>
                ) : null}
                <select value={sortMode} onChange={(e) => setSortMode(e.target.value as SortMode)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-slate-700">
                  <option value="date">按日期排序</option>
                  <option value="dup">按多通道命中</option>
                  <option value="source">按来源分组</option>
                </select>
                <input value={innerFilter} onChange={(e) => setInnerFilter(e.target.value)} placeholder="结果内筛选" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[12px] focus:border-brand focus:outline-none sm:w-32" />
                <label className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1.5 text-[12px] ${onlyValid ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-300 bg-white text-slate-600'}`}>
                  <input type="checkbox" checked={onlyValid} onChange={(e) => setOnlyValid(e.target.checked)} className="h-3.5 w-3.5 accent-[#059669]" />
                  仅看有效
                </label>
                <button className="btn !py-1.5 !text-[12px]" disabled={checking} onClick={() => void runCheck(allVisibleItems)}>
                  {checking ? '检测中…' : '检测链接'}
                </button>
                <button className="btn !py-1.5 !text-[12px]" onClick={() => exportCsv(allVisibleItems, data.q)}>导出 CSV</button>
                <button className="btn !py-1.5 !text-[12px]" onClick={() => { setQuery(''); setData(null); setError(null); setSearchParams({}); }}>实时动态</button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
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
                        {ch.status === 'error' && <button onClick={() => void runSearch(data.q, [ch.source], data.pan, 1)} className="font-medium text-brand hover:underline">重试</button>}
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {ch.status === 'error'
                        ? <span className="text-red-600">{ch.error}</span>
                        : <span className="tabular-nums">{ch.count} 条 / 共 {ch.total} 条 · {ch.elapsed_ms}ms{ch.note ? ` · ${ch.note}` : ''}</span>}
                    </div>
                  </div>
                );
              })}
            </div>

            {view === 'compare' && (
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                {data.channels.map((ch) => (
                  <ChannelPanel key={ch.source} ch={ch} query={innerFilter} busyId={busyId} checkMap={checkMap} favKeys={favKeys} onOpen={handleOpen} onCopy={handleCopy} onFav={toggleFav} />
                ))}
              </div>
            )}

            {view === 'merged' && (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-500">
                  <span>去重汇总（{mergedFiltered.length} 条）</span>
                  <span className="font-normal">按标题或直链归一化合并，多通道命中会标注；检测基于海外出口，结果仅供参考</span>
                </div>
                {mergedFiltered.length === 0 ? (
                  <div className="px-3 py-10 text-center text-[12px] text-slate-400">无匹配结果</div>
                ) : (
                  <div className="max-h-[900px] overflow-y-auto">
                    {mergedFiltered.map((it) => (
                      <ItemRow key={itemKey(it)} item={it} busy={busyId === itemKey(it)} check={checkMap[it.url || '']} faved={favKeys.has(itemKey(it))} onOpen={handleOpen} onCopy={handleCopy} onFav={toggleFav} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {view === 'disk' && (
              <div className="mt-3">
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-semibold text-slate-800">网盘分布</span>
                    {diskGroups.map(([disk, list]) => (
                      <button key={disk} onClick={() => setDiskFilter(diskFilter === disk ? '' : disk)} className={`chip ${diskFilter === disk ? '!border-brand !bg-brand-light !text-brand' : 'hover:border-brand/40'}`}>
                        {disk} <b className="tabular-nums">{list.length}</b>
                      </button>
                    ))}
                    {diskFilter && <button onClick={() => setDiskFilter('')} className="text-[11px] text-brand hover:underline">清除网盘筛选</button>}
                  </div>
                </div>
                <div className="mt-3 space-y-3">
                  {diskGroups.map(([disk, list]) => (
                    <section key={disk} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-slate-900">{disk}</span>
                          <span className="text-[11px] text-slate-500">{list.length} 条</span>
                        </div>
                        <button onClick={() => { const p = PAN_TYPES.find((x) => x.label === disk.replace(/网盘|云盘|链接/g, '')); if (p) void runSearch(data.q, selected, p.key, 1); }} className="text-[11px] text-brand hover:underline">
                          仅搜此类型
                        </button>
                      </div>
                      <div className="max-h-[420px] overflow-y-auto">
                        {list.map((it) => (
                          <ItemRow key={itemKey(it)} item={it} busy={busyId === itemKey(it)} check={checkMap[it.url || '']} faved={favKeys.has(itemKey(it))} onOpen={handleOpen} onCopy={handleCopy} onFav={toggleFav} />
                        ))}
                      </div>
                    </section>
                  ))}
                  {!diskGroups.length && <div className="rounded-lg border border-slate-200 px-3 py-10 text-center text-[12px] text-slate-400">无匹配结果</div>}
                </div>
              </div>
            )}

            {view === 'favs' && (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="text-[12px] font-semibold text-slate-700">本地收藏夹（{favs.length} 条 · 仅存在本浏览器）</span>
                  <div className="flex items-center gap-2">
                    <button className="btn !py-1 !text-[11px]" disabled={!favs.length} onClick={() => exportCsv(favs, '收藏夹')}>导出 CSV</button>
                    <button className="btn !py-1 !text-[11px] !text-red-600" disabled={!favs.length} onClick={() => { setFavs([]); writeJson(FAV_KEY, []); notify('收藏夹已清空'); }}>清空</button>
                  </div>
                </div>
                {favs.length === 0 ? (
                  <div className="px-3 py-10 text-center text-[12px] text-slate-400">还没有收藏的资源，在任意结果上点「收藏」即可保存</div>
                ) : (
                  <div className="max-h-[900px] overflow-y-auto">
                    {favs.map((it) => (
                      <ItemRow key={itemKey(it)} item={it} busy={busyId === itemKey(it)} check={checkMap[it.url || '']} faved onOpen={handleOpen} onCopy={handleCopy} onFav={toggleFav} />
                    ))}
                  </div>
                )}
              </div>
            )}

            <footer className="mt-6 border-t border-slate-200 pt-3 text-[11px] text-slate-400">
              网盘类型优先真实下发到各站接口，不支持该参数的站点按站内标签筛选并注明；链接检测由海外出口发起，403 可能是防盗链或需登录而非失效，请以实际打开为准。磁力科普站仅检索站内技术词条。
            </footer>
          </>
        )}
      </main>
      {toast && <div className="fixed bottom-5 right-5 rounded-lg border border-slate-300 bg-slate-900 px-3 py-2 text-[12px] text-white shadow-sm">{toast}</div>}
    </div>
  );
}
