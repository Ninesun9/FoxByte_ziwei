'use client';

import { useState } from 'react';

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
      className="space-y-4 rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4"
      onSubmit={event => {
        event.preventDefault();
        onSubmit(values);
      }}
    >
      <div>
        <label className="text-xs font-medium text-muted">姓名</label>
        <input
          className="mt-1 w-full rounded-md border border-[var(--line)] bg-white px-3 py-2 text-sm"
          value={values.name}
          onChange={event => update('name', event.target.value)}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input
          aria-label="年份"
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          value={values.year}
          onChange={event => update('year', event.target.value)}
        />
        <input
          aria-label="月份"
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          value={values.month}
          onChange={event => update('month', event.target.value)}
        />
        <input
          aria-label="日期"
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          value={values.day}
          onChange={event => update('day', event.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          value={values.gender}
          onChange={event => update('gender', event.target.value as 'male' | 'female')}
        >
          <option value="male">男</option>
          <option value="female">女</option>
        </select>
        <input
          aria-label="时辰"
          disabled={values.unknownTime}
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm disabled:bg-stone-100"
          value={values.hour}
          onChange={event => update('hour', event.target.value)}
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={values.unknownTime} onChange={event => update('unknownTime', event.target.checked)} />
        时辰不详
      </label>
      <div className="grid grid-cols-2 gap-2">
        <input
          aria-label="城市"
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          value={values.city}
          onChange={event => update('city', event.target.value)}
        />
        <input
          aria-label="经度"
          className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          value={values.longitude}
          onChange={event => update('longitude', event.target.value)}
        />
      </div>
      <button className="w-full rounded-md bg-slateAction px-4 py-2 text-sm font-medium text-white disabled:opacity-60" disabled={loading}>
        {loading ? '起盘中' : '起盘'}
      </button>
    </form>
  );
}
