import { daysAgo, money, sum } from "../lib/data";
import ThemeToggle from "./ThemeToggle";

export default function Header({ items, onNotify }) {
  const month = daysAgo(0).slice(0, 7);
  const stats = [
    ["Spent this month", money(sum(items.filter((e) => e.spentOn.startsWith(month))))],
    ["All time", money(sum(items))],
    ["Entries", items.length],
  ];
  return (
    <header>
      <div className="title">
        <h1>My expenses</h1>
        <ThemeToggle onNotify={onNotify} />
      </div>
      {stats.map(([label, value]) => (
        <p key={label}>{label} <strong>{value}</strong></p>
      ))}
    </header>
  );
}
