'use client';

import { useState } from 'react';
import { IconCompass } from '@/components/ui/icons';

export interface BirthFormValues {
  name: string;
  year: string;
  month: string;
  day: string;
  hour: string;
  unknownTime: boolean;
  gender: 'male' | 'female';
  province: string;
  city: string;
  longitude: string;
}

// 十二时辰（地支序号 + 时段），用于下拉。子时跨日按 23–01 计。
const SHICHEN_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: '子时 23:00–01:00' },
  { value: 1, label: '丑时 01:00–03:00' },
  { value: 2, label: '寅时 03:00–05:00' },
  { value: 3, label: '卯时 05:00–07:00' },
  { value: 4, label: '辰时 07:00–09:00' },
  { value: 5, label: '巳时 09:00–11:00' },
  { value: 6, label: '午时 11:00–13:00' },
  { value: 7, label: '未时 13:00–15:00' },
  { value: 8, label: '申时 15:00–17:00' },
  { value: 9, label: '酉时 17:00–19:00' },
  { value: 10, label: '戌时 19:00–21:00' },
  { value: 11, label: '亥时 21:00–23:00' },
];

const initialValues: BirthFormValues = {
  name: '',
  year: '1990',
  month: '5',
  day: '12',
  hour: '4',
  unknownTime: false,
  gender: 'male',
  province: '',
  city: '',
  longitude: '',
};

export function BirthProfileForm({
  loading,
  onSubmit,
}: {
  loading: boolean;
  onSubmit: (values: BirthFormValues) => void;
}) {
  const [values, setValues] = useState(initialValues);

  function update<K extends keyof BirthFormValues>(key: K, value: BirthFormValues[K]) {
    setValues(current => ({ ...current, [key]: value }));
  }

  return (
    <form
      className="panel space-y-4"
      onSubmit={event => {
        event.preventDefault();
        onSubmit(values);
      }}
    >
      <h2 className="panel-head"><IconCompass />排盘信息</h2>

      <div>
        <label className="label">姓名</label>
        <input className="mt-1.5" placeholder="可留空" value={values.name} onChange={event => update('name', event.target.value)} />
      </div>

      <div>
        <label className="label">公历生辰</label>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          <input aria-label="年份" placeholder="年" value={values.year} onChange={event => update('year', event.target.value)} />
          <input aria-label="月份" placeholder="月" value={values.month} onChange={event => update('month', event.target.value)} />
          <input aria-label="日期" placeholder="日" value={values.day} onChange={event => update('day', event.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">性别</label>
          <select
            className="mt-1.5"
            value={values.gender}
            onChange={event => update('gender', event.target.value as 'male' | 'female')}
          >
            <option value="male">男 · 乾</option>
            <option value="female">女 · 坤</option>
          </select>
        </div>
        <div>
          <label className="label">时辰</label>
          <select
            aria-label="时辰"
            disabled={values.unknownTime}
            className="mt-1.5"
            value={values.hour}
            onChange={event => update('hour', event.target.value)}
          >
            {SHICHEN_OPTIONS.map(o => (
              <option key={o.value} value={String(o.value)}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
        <input
          type="checkbox"
          className="!h-4 !w-4 rounded border-line accent-[var(--gold)]"
          checked={values.unknownTime}
          onChange={event => update('unknownTime', event.target.checked)}
        />
        时辰不详（按子时起盘，可后续校准）
      </label>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">省份</label>
          <input aria-label="省份" placeholder="可选" className="mt-1.5" value={values.province} onChange={event => update('province', event.target.value)} />
        </div>
        <div>
          <label className="label">城市</label>
          <input aria-label="城市" placeholder="可选" className="mt-1.5" value={values.city} onChange={event => update('city', event.target.value)} />
        </div>
      </div>

      <div>
        <label className="label">经度</label>
        <input aria-label="经度" placeholder="可选（如 116.4）" className="mt-1.5" value={values.longitude} onChange={event => update('longitude', event.target.value)} />
        <p className="mt-1 text-[11px] leading-4 text-muted">填经度将按真太阳时（经度时差+均时差）自动校正起盘时辰。</p>
      </div>

      <button className="btn btn-primary w-full tracking-[0.3em]" disabled={loading}>
        {loading ? '起盘中' : '起盘'}
      </button>
    </form>
  );
}
