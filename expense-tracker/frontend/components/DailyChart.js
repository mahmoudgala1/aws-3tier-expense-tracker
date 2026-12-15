"use client";
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORIES, COLORS, money, stackBy, sum } from "../lib/data";

export const tooltip = {
  formatter: money,
  contentStyle: { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 10 },
  itemStyle: { color: "var(--ink)" },
  labelStyle: { color: "var(--ink)" },
};

export default function DailyChart({ items, month, onClose }) {
  const inMonth = items.filter((e) => e.spentOn.startsWith(month));
  const byDay = Object.fromEntries(
    stackBy(inMonth, (e) => Number(e.spentOn.slice(8))).map((d) => [d.name, d])
  );
  const [year, m] = month.split("-").map(Number);
  // One entry per calendar day, so days without spending show as gaps.
  const data = Array.from({ length: new Date(year, m, 0).getDate() }, (_, i) => ({
    ...byDay[i + 1],
    day: i + 1,
  }));

  return (
    <section className="wide">
      <div className="title">
        <h2>Daily spending in {month}, total {money(sum(inMonth))}</h2>
        <button type="button" onClick={onClose}>Close</button>
      </div>
      <ResponsiveContainer height={240}>
        <BarChart data={data}>
          <XAxis dataKey="day" tickLine={false} axisLine={false} />
          <YAxis width={60} tickLine={false} axisLine={false} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--line)" }} labelFormatter={(d) => `${month}-${String(d).padStart(2, "0")}`} />
          <Legend />
          {CATEGORIES.map((category, i) => (
            <Bar key={category} dataKey={category} stackId="day" fill={COLORS[i]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}
