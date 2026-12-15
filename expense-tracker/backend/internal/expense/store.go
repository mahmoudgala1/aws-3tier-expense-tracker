package expense

import (
	"context"
	"database/sql"
)

type Expense struct {
	ID          int64   `json:"id"`
	Description string  `json:"description"`
	Amount      float64 `json:"amount"`
	Category    string  `json:"category"`
	SpentOn     string  `json:"spentOn"`
}

type Store struct{ db *sql.DB }

func NewStore(db *sql.DB) *Store { return &Store{db} }

func (s *Store) List(ctx context.Context) ([]Expense, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, description, amount, category, DATE_FORMAT(spent_on, '%Y-%m-%d')
		 FROM expenses ORDER BY spent_on DESC, id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := []Expense{}
	for rows.Next() {
		var e Expense
		if err := rows.Scan(&e.ID, &e.Description, &e.Amount, &e.Category, &e.SpentOn); err != nil {
			return nil, err
		}
		list = append(list, e)
	}
	return list, rows.Err()
}

func (s *Store) Create(ctx context.Context, e *Expense) error {
	res, err := s.db.ExecContext(ctx,
		`INSERT INTO expenses (description, amount, category, spent_on) VALUES (?, ?, ?, ?)`,
		e.Description, e.Amount, e.Category, e.SpentOn)
	if err != nil {
		return err
	}
	e.ID, err = res.LastInsertId()
	return err
}

func (s *Store) Delete(ctx context.Context, id int64) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM expenses WHERE id = ?`, id)
	return err
}

type Filter struct{ From, To, Category string }

type Page struct {
	Items []Expense `json:"items"`
	Count int       `json:"count"` // all matches, not only this page
	Sum   float64   `json:"sum"`
}

func (s *Store) Page(ctx context.Context, f Filter, limit, offset int) (Page, error) {
	where, args := " WHERE 1=1", []any{}
	add := func(condition, value string) {
		if value != "" {
			where += " AND " + condition
			args = append(args, value)
		}
	}
	add("spent_on >= ?", f.From)
	add("spent_on <= ?", f.To)
	add("category = ?", f.Category)

	p := Page{Items: []Expense{}}
	err := s.db.QueryRowContext(ctx,
		"SELECT COUNT(*), COALESCE(SUM(amount), 0) FROM expenses"+where, args...).Scan(&p.Count, &p.Sum)
	if err != nil {
		return p, err
	}

	rows, err := s.db.QueryContext(ctx,
		"SELECT id, description, amount, category, DATE_FORMAT(spent_on, '%Y-%m-%d') FROM expenses"+
			where+" ORDER BY spent_on DESC, id DESC LIMIT ? OFFSET ?",
		append(args, limit, offset)...)
	if err != nil {
		return p, err
	}
	defer rows.Close()

	for rows.Next() {
		var e Expense
		if err := rows.Scan(&e.ID, &e.Description, &e.Amount, &e.Category, &e.SpentOn); err != nil {
			return p, err
		}
		p.Items = append(p.Items, e)
	}
	return p, rows.Err()
}
