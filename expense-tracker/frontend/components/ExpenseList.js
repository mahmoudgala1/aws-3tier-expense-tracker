"use client";
import { useEffect, useState } from "react";
import { CATEGORIES, daysAgo, money, sum } from "../lib/data";

const PERIODS = [["All time", null], ["Last 7 days", 7], ["Last 30 days", 30], ["Last 90 days", 90]];

const PAGE_SIZE = 10;

export default function ExpenseList({ items, onDelete, onError }) {
  const [days, setDays] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [server, setServer] = useState(null);
  // Sample rows exist only in the browser, so they are paged here.
  const isSample = items.length === 0 || items.some((e) => e.id < 0);

  // Reloads when the page or filters change, and after an add or delete (items changes).
  useEffect(() => {
    if (isSample) return setServer(null);
    const controller = new AbortController();
    const query = new URLSearchParams({ page, pageSize: PAGE_SIZE, category });
    if (days) {
      query.set("from", daysAgo(days - 1));
      query.set("to", daysAgo(0));
    }
    fetch(`/api/expenses/page?${query}`, { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((data) => {
        const last = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
        if (page > last) setPage(last);
        else setServer(data);
      })
      .catch((err) => {
        if (err.name !== "AbortError") onError("Couldn’t load this page of expenses.");
      });
    return () => controller.abort();
  }, [items, page, days, category]);

  const shown = items.filter(
    (e) =>
      (!days || (e.spentOn >= daysAgo(days - 1) && e.spentOn <= daysAgo(0))) &&
      (!category || e.category === category)
  );

  const count = server ? server.count : shown.length;
  const total = server ? server.sum : sum(shown);
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const current = Math.min(page, pages); // stays valid after deleting the last row of a page
  const rows = server ? server.items : shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <section>
      <div className="title">
        <h2>Expenses</h2>
        <select aria-label="Period" value={days} onChange={(e) => { setDays(e.target.value); setPage(1); }}>
          {PERIODS.map(([label, n]) => <option key={label} value={n ?? ""}>{label}</option>)}
        </select>
        <select aria-label="Filter by category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <p>{count} matching, total {money(total)}</p>
      {count === 0 ? <p>No expenses match. Try a longer period or another category.</p> : (
        <div className="scroll" key={`${days}-${category}-${current}`}>
          <table>
            <thead>
              <tr><th>Date</th><th>Description</th><th>Category</th><th className="num">Amount</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td>{e.spentOn}</td>
                  <td>{e.description}</td>
                  <td>{e.category}</td>
                  <td className="num">{money(e.amount)}</td>
                  <td><button className="del" onClick={() => onDelete(e.id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
          <span>Page {current} of {pages}</span>
          <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
