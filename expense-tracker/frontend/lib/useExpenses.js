"use client";
import { useEffect, useState } from "react";
import { sampleRows } from "./data";

async function request(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error((await res.text()).trim(), { cause: res.status });
  return res;
}

export function useExpenses() {
  const [items, setItems] = useState([]);
  const [toast, setToast] = useState(null);
  // A new id restarts the toast, even when the message repeats.
  const notify = (message, type = "success") => setToast({ message, type, id: Date.now() });
  const setError = (message) => (message ? notify(message, "error") : setToast(null));

  async function load() {
    try {
      const data = await (await request("/api/expenses", { cache: "no-store" })).json();
      setItems(data.length ? data : sampleRows());
      setError("");
      return true;
    } catch {
      setError("Couldn’t reach the backend. Check that the API is running, then reload.");
    }
  }

  useEffect(() => {
    setItems(sampleRows());
    load().then((ok) => ok && notify("Expenses loaded"));
  }, []);

  async function add(expense) {
    try {
      await request("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(expense),
      });
    } catch (err) {
      // A 400 carries the API's reason; anything else means the backend failed.
      setError(err.cause === 400 ? `Couldn’t save: ${err.message}.` : "Couldn’t save the expense. Check the backend and try again.");
      return false;
    }
    if (await load()) notify("Expense added");
    return true;
  }

  async function remove(id) {
    if (id < 0) {
      setItems((current) => current.filter((e) => e.id !== id));
      return notify("Sample expense removed");
    }
    try {
      await request(`/api/expenses/${id}`, { method: "DELETE" });
      if (await load()) notify("Expense deleted");
    } catch {
      setError("Couldn’t delete the expense. Try again.");
    }
  }

  return { items, toast, notify, setError, add, remove };
}
