import { useState } from 'react';
import {
  GUIDE_CHECKED_AT,
  GUIDE_INTRO,
  GUIDE_PICKS,
  GUIDE_RULES,
  GUIDE_SERVICES,
  GUIDE_TABLE,
} from './guideData';

type Section = 'policy' | 'entry' | 'rules';

function SourceLinks({ links }: { links: { label: string; url: string }[] }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
      <span className="text-slate-400">来源：</span>
      {links.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
          {s.label}
        </a>
      ))}
    </span>
  );
}

export default function GuideView({ onBack }: { onBack: () => void }) {
  const [section, setSection] = useState<Section>('policy');
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-slate-900">网盘拉新推荐 · 知识区</span>
          <span className="chip !border-slate-200 !bg-white tabular-nums">政策核对 {GUIDE_CHECKED_AT}</span>
          <span className="text-[11px] text-slate-500">单价与结算以签约服务商后台及最新公告为准，不承诺收益</span>
        </div>
        <button className="btn !py-1 !text-[11px]" onClick={onBack}>返回检索</button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {([
          ['policy', '现行政策与单价'],
          ['entry', '官方入口与服务商'],
          ['rules', '合规红线与避坑'],
        ] as [Section, string][]).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setSection(k)}
            className={`rounded-md border px-2.5 py-1 text-[12px] font-medium ${section === k ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-brand/40 hover:text-brand'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
        {GUIDE_INTRO.map((g) => (
          <div key={g.title} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="text-[12.5px] font-semibold text-slate-900">{g.title}</div>
            <p className="mt-1 text-[12px] leading-relaxed text-slate-600">{g.text}</p>
          </div>
        ))}
      </div>

      {section === 'policy' && (
        <>
          <section className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 bg-slate-50/80 px-3 py-2">
              <span className="text-[13px] font-semibold text-slate-900">2026 年 12 月主流网盘拉新政策速查</span>
              <span className="text-[11px] text-slate-500">手机端左右滑动查看完整表格</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                    <th className="px-3 py-2 font-semibold">网盘</th>
                    <th className="px-3 py-2 font-semibold">拉新单价</th>
                    <th className="px-3 py-2 font-semibold">转存 / 促活</th>
                    <th className="px-3 py-2 font-semibold">会员分成</th>
                    <th className="px-3 py-2 font-semibold">结算节奏</th>
                    <th className="px-3 py-2 font-semibold">入口与关键口径</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {GUIDE_TABLE.map((r) => (
                    <tr key={r.pan} className="align-top hover:bg-slate-50/60">
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{r.pan}</td>
                      <td className="px-3 py-2.5 font-medium text-slate-800">{r.nu}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.save}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.vip}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.settle}</td>
                      <td className="max-w-[360px] px-3 py-2.5 text-slate-600">
                        <div className="font-medium text-slate-800">{r.entry}</div>
                        <div className="mt-0.5 leading-relaxed">{r.note}</div>
                        <SourceLinks links={r.source} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-3 rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50/80 px-3 py-2 text-[13px] font-semibold text-slate-900">按流量场景怎么选</div>
            <div className="divide-y divide-slate-100">
              {GUIDE_PICKS.map((p) => (
                <div key={p.scene} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="w-full shrink-0 text-[12px] text-slate-500 sm:w-48">{p.scene}</span>
                  <span className="text-[12.5px] font-semibold text-brand">{p.pick}</span>
                  <span className="text-[12px] text-slate-600">{p.why}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {section === 'entry' && (
        <section className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50/80 px-3 py-2 text-[13px] font-semibold text-slate-900">官方入口与一级服务商（点击直达）</div>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            {GUIDE_SERVICES.map((s) => (
              <a key={s.name} href={s.url} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2.5 hover:bg-slate-50">
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-semibold text-slate-900">{s.name}</span>
                  <span className="block truncate text-[11.5px] text-slate-500">{s.desc}</span>
                </span>
                <span className="shrink-0 text-[11px] text-brand">打开 ↗</span>
              </a>
            ))}
          </div>
          <p className="px-3 py-2.5 text-[11.5px] leading-relaxed text-slate-500">
            提醒：标注「一级服务商」的是第三方公司，签约需实名；注册时填错邀请码通常无法补填。优先同时对比 2~3 家一级服务商同一项目的报价与结算记录。
          </p>
        </section>
      )}

      {section === 'rules' && (
        <div className="mt-3 space-y-2.5">
          {GUIDE_RULES.map((r) => (
            <section key={r.title} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5">
              <div className="text-[12.5px] font-semibold text-slate-900">{r.title}</div>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-600">{r.text}</p>
              <SourceLinks links={r.source} />
            </section>
          ))}
        </div>
      )}

      <p className="mt-3 text-[11px] text-slate-400">
        本区为公开规则与服务商公示信息的核对整理，不构成收益承诺；政策调整频繁，实际以各平台后台与最新公告为准。
      </p>
    </div>
  );
}
