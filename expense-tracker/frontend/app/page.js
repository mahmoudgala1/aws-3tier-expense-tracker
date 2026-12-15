"use client";
import Charts from "../components/Charts";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from "../components/ExpenseList";
import Header from "../components/Header";
import Toast from "../components/Toast";
import { useExpenses } from "../lib/useExpenses";

export default function Dashboard() {
  const { items, toast, notify, setError, add, remove } = useExpenses();
  return (
    <main>
      <Header items={items} onNotify={notify} />
      <ExpenseForm onAdd={add} onError={setError} />
      {items.some((e) => e.id < 0) && <p>Showing sample data. Add an expense to replace it with your own.</p>}
      <Charts items={items} />
      <ExpenseList items={items} onDelete={remove} onError={setError} />
      {toast && <Toast key={toast.id} message={toast.message} type={toast.type} onClose={() => setError("")} />}
    </main>
  );
}
