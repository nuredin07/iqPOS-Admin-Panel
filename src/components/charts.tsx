import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { dateLong, dateShort, money, moneyCompact } from '../lib/format'


const axis = { stroke: 'var(--text-3)', fontSize: 12, tickLine: false, axisLine: false } as const

type TipProps = { active?: boolean; payload?: { value: number; payload: Record<string, unknown> }[]; label?: string | number }

function MoneyTip({ active, payload, title }: TipProps & { title: (p: Record<string, unknown>) => string }) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  return (
    <div className="chart-tooltip">
      <span style={{ opacity: 0.7 }}>{title(p.payload)}</span>
      <b>{money(p.value)}</b>
    </div>
  )
}

/** Single-series daily revenue (area + 2px line, crosshair tooltip). */
export function RevenueChart({ data, height = 280 }: { data: { day: string; date: Date; revenue: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey="day" {...axis} tickFormatter={(_, i) => dateShort(data[i]?.date ?? new Date())} minTickGap={24} />
        <YAxis {...axis} width={64} tickFormatter={(v: number) => moneyCompact(v)} />
        <Tooltip
          cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '4 4' }}
          content={<MoneyTip title={(p) => dateLong(p.date as Date)} />}
        />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke="var(--series-1)"
          strokeWidth={2}
          fill="url(#rev-fill)"
          activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Single-series vertical bars with a per-bar tooltip. */
export function MoneyBars({ data, x, y, height = 240, format }: { data: Record<string, unknown>[]; x: string; y: string; height?: number; format?: (v: string) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="var(--grid)" />
        <XAxis dataKey={x} {...axis} tickFormatter={format} interval="preserveStartEnd" />
        <YAxis {...axis} width={64} tickFormatter={(v: number) => moneyCompact(v)} />
        <Tooltip cursor={{ fill: 'var(--surface-hover)' }} content={<MoneyTip title={(p) => (format ? format(String(p[x])) : String(p[x]))} />} />
        <Bar dataKey={y} fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  )
}
