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
  city: string;
  longitude: string;
}

const initialValues: BirthFormValues = {
  name: '',
  year: '1990',
  month: '5',
  day: '12',
  hour: '4',
  unknownTime: false,
  gender: 'male',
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
          <input
            aria-label="时辰"
            disabled={values.unknownTime}
            placeholder="0–11"
            className="mt-1.5"
            value={values.hour}
            onChange={event => update('hour', event.target.value)}
          />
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
          <label className="label">城市</label>
          <input aria-label="城市" placeholder="可选" className="mt-1.5" value={values.city} onChange={event => update('city', event.target.value)} />
        </div>
        <div>
          <label className="label">经度</label>
          <input aria-label="经度" placeholder="可选" className="mt-1.5" value={values.longitude} onChange={event => update('longitude', event.target.value)} />
        </div>
      </div>

      <button className="btn btn-primary w-full tracking-[0.3em]" disabled={loading}>
        {loading ? '起盘中' : '起盘'}
      </button>
    </form>
  );
}
