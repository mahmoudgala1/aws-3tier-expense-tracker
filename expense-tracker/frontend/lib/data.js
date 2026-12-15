export const CATEGORIES = ["Food", "Transport", "Bills", "Shopping", "Health", "Other"];
export const COLORS = ["#e5484d", "#3b82f6", "#f2a93b", "#c04fa8", "#0ea5a0", "#7c85a3"]; // same order as CATEGORIES

export const money = (n) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Local date as YYYY-MM-DD
export const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString("en-CA");
};

export const sum = (list) => list.reduce((total, e) => total + e.amount, 0);

export function sumBy(list, key) {
  const out = {};
  for (const e of list) out[key(e)] = (out[key(e)] || 0) + e.amount;
  return Object.entries(out).map(([name, total]) => ({ name, total: Math.round(total * 100) / 100 }));
}

// Browser-only rows; a negative id marks a sample.
export const sampleRows = () =>
  Array.from({ length: 30 }, (_, i) => {
    const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
    return {
      id: -(i + 1),
      description: `Sample ${category.toLowerCase()} expense`,
      amount: Math.round((5 + Math.random() * 195) * 100) / 100,
      category,
      spentOn: daysAgo(Math.floor(Math.random() * 180)),
    };
  }).sort((a, b) => b.spentOn.localeCompare(a.spentOn));

// One row per key with a total for each category, for stacked bars.
export function stackBy(list, key) {
  const rows = {};
  for (const e of list) {
    const name = key(e);
    rows[name] ??= { name };
    rows[name][e.category] = (rows[name][e.category] || 0) + e.amount;
  }
  return Object.values(rows);
}
