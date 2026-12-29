import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Label, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const CHART_COLORS = ['rgb(var(--brand))', 'rgb(var(--gold))', 'rgb(var(--copper))', '#6E8B7A', '#8C7A5B', '#4F6470', '#B7AFA0', '#7C5A4B'];
const axis = { fontSize: 11, fill: 'rgb(var(--muted))' };
const tooltipStyle = { contentStyle: { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 10, fontSize: 12, color: 'rgb(var(--ink))' } };

export function ChartBox({ title, children, height = 220, empty }: { title: string; children: ReactNode; height?: number; empty?: boolean }) {
  return (
    <div className="card p-4">
      <div className="mb-3 text-sm font-semibold">{title}</div>
      <div style={{ height }}>
        {empty ? <div className="grid h-full place-items-center text-sm text-muted">Sem dados registrados</div> : children}
      </div>
    </div>
  );
}

export function SimpleBar({ data, color = 'rgb(var(--brand))', horizontal, onClick }: { data: { name: string; value: number }[]; color?: string; horizontal?: boolean; onClick?: (name: string) => void }) {
  return (
    <ResponsiveContainer>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 20 : -16, right: 8, top: 4, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" horizontal={!horizontal} vertical={!!horizontal} />
        {horizontal ? <><XAxis type="number" tick={axis} allowDecimals={false} /><YAxis type="category" dataKey="name" tick={axis} width={130} /></>
          : <><XAxis dataKey="name" tick={axis} interval={0} /><YAxis tick={axis} allowDecimals={false} /></>}
        <Tooltip {...tooltipStyle} cursor={{ fill: 'rgb(var(--ink) / 0.04)' }} />
        <Bar dataKey="value" name="Quantidade" fill={color} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={36}
          onClick={(d: any) => onClick?.(d.name)} cursor={onClick ? 'pointer' : undefined} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, colors, onClick, centerLabel }: { data: { name: string; value: number; key?: string }[]; colors?: string[]; onClick?: (key: string) => void; centerLabel?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <ResponsiveContainer>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none"
          onClick={(d: any) => onClick?.(d.key ?? d.name)} cursor={onClick ? 'pointer' : undefined}>
          {data.map((_, i) => <Cell key={i} fill={(colors ?? CHART_COLORS)[i % (colors ?? CHART_COLORS).length]} />)}
          <Label position="center" content={({ viewBox }: any) => viewBox ? (
            <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="central">
              <tspan x={viewBox.cx} dy="-0.4em" style={{ fontSize: 26, fontWeight: 600, fill: 'rgb(var(--ink))' }}>{total}</tspan>
              <tspan x={viewBox.cx} dy="1.5em" style={{ fontSize: 11, fill: 'rgb(var(--muted))' }}>{centerLabel ?? 'total'}</tspan>
            </text>
          ) : null} />
        </Pie>
        <Tooltip {...tooltipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function SimpleLine({ data, lines, yDomain }: { data: Record<string, any>[]; lines: { key: string; name: string; color?: string }[]; yDomain?: [number | 'auto', number | 'auto'] }) {
  return (
    <ResponsiveContainer>
      <LineChart data={data} margin={{ left: -16, right: 12, top: 6, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" />
        <XAxis dataKey="name" tick={axis} />
        <YAxis tick={axis} domain={yDomain ?? ['auto', 'auto']} />
        <Tooltip {...tooltipStyle} />
        {lines.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {lines.map((l, i) => (
          <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color ?? CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2.2} dot={{ r: 3.5 }} connectNulls />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
