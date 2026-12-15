"use client";
import { useState } from "react";
import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CATEGORIES, COLORS, money, stackBy, sumBy } from "../lib/data";
import DailyChart, { tooltip } from "./DailyChart";

export default function Charts({ items }) {
  const [month, setMonth] = useState(null);
  const byCategory = sumBy(items, (e) => e.category);
  const byMonth = stackBy(items, (e) => e.spentOn.slice(0, 7))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(-6);

  return (
    <div className="charts">
      <section>
        <h2>Monthly spending</h2>
        <p>Click a bar to see that month day by day.</p>
        <ResponsiveContainer height={280}>
          <BarChart data={byMonth}>
            <XAxis dataKey="name" tickLine={false} axisLine={false} />
            <YAxis width={60} tickLine={false} axisLine={false} />
            <Tooltip {...tooltip} cursor={{ fill: "var(--line)" }} />
            <Legend />
            {CATEGORIES.map((category, i) => (
              <Bar
                key={category}
                dataKey={category}
                stackId="month"
                fill={COLORS[i]}
                maxBarSize={48}
                cursor="pointer"
                onClick={(bar) => setMonth(bar.payload.name)}
              >
                {byMonth.map((m) => (
                  <Cell key={m.name} fillOpacity={!month || m.name === month ? 1 : 0.35} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </section>
      <section>
        <h2>By category, all time</h2>
        <ResponsiveContainer height={240}>
          <PieChart>
            <Pie data={byCategory} dataKey="total" nameKey="name" innerRadius={55} outerRadius={85} stroke="var(--card)" label={(d) => d.name}>
              {byCategory.map((c) => (
                <Cell key={c.name} fill={COLORS[CATEGORIES.indexOf(c.name)] || COLORS[5]} />
              ))}
            </Pie>
            <Tooltip {...tooltip} />
          </PieChart>
        </ResponsiveContainer>
      </section>
      {byMonth.some((m) => m.name === month) && (
        <DailyChart key={month} items={items} month={month} onClose={() => setMonth(null)} />
      )}
    </div>
  );
}
