"use client";
import { useEffect, useState } from "react";
import { CATEGORIES, daysAgo } from "../lib/data";

function validate({ description, amount, spentOn }) {
  const errors = {};
  if (description.trim().length > 120) errors.description = "Use 120 characters or fewer.";
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0 || Number(amount) > 99999999)
    errors.amount = "Enter an amount above 0, with up to 2 decimals.";
  if (!spentOn) errors.spentOn = "Choose a date.";
  else if (spentOn > daysAgo(0)) errors.spentOn = "The date can’t be in the future.";
  return errors;
}

export default function ExpenseForm({ onAdd, onError }) {
  const [form, setForm] = useState({ description: "", amount: "", category: "Food", spentOn: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => setForm((f) => ({ ...f, spentOn: daysAgo(0) })), []);

  const field = (name, label) => ({
    value: form[name],
    onChange: (e) => {
      setForm({ ...form, [name]: e.target.value });
      setErrors({ ...errors, [name]: undefined });
    },
    "aria-label": label,
    "aria-invalid": !!errors[name],
  });
  const message = (name) => errors[name] && <small>{errors[name]}</small>;

  async function submit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return onError("Fix the highlighted fields.");
    setSaving(true);
    const saved = await onAdd({ ...form, description: form.description.trim(), amount: Number(form.amount) });
    setSaving(false);
    if (saved) setForm({ ...form, description: "", amount: "" });
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field grow">
        <input placeholder="Description" {...field("description", "Description")} />
        {message("description")}
      </div>
      <div className="field">
        <input inputMode="decimal" placeholder="Amount" {...field("amount", "Amount")} />
        {message("amount")}
      </div>
      <div className="field">
        <select {...field("category", "Category")}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div className="field">
        <input type="date" {...field("spentOn", "Date")} />
        {message("spentOn")}
      </div>
      <button disabled={saving}>{saving ? "Adding…" : "Add expense"}</button>
    </form>
  );
}
