package expense

import (
	"encoding/json"
	"log"
	"math"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
)

// Keep in step with CATEGORIES in frontend/lib/data.js.
var categories = []string{"Food", "Transport", "Bills", "Shopping", "Health", "Other"}

// validate returns a message for the first problem found, or "" if the expense is valid.
func validate(e Expense) string {
	date, err := time.Parse("2006-01-02", e.SpentOn)
	cents := e.Amount * 100
	switch {
	case e.Amount <= 0 || e.Amount > 99999999:
		return "amount must be above 0 and at most 99999999"
	case math.Abs(cents-math.Round(cents)) > 1e-4:
		return "amount can have up to 2 decimals"
	case !slices.Contains(categories, e.Category):
		return "unknown category"
	case err != nil:
		return "date must be YYYY-MM-DD"
	// The server may run in UTC while the user is up to 14 hours ahead.
	case date.After(time.Now().UTC().Add(24 * time.Hour)):
		return "date cannot be in the future"
	case len([]rune(e.Description)) > 120:
		return "description must be 120 characters or fewer"
	}
	return ""
}

type Handler struct{ store *Store }

func NewHandler(s *Store) *Handler { return &Handler{s} }

func (h *Handler) Register(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/expenses", h.list)
	mux.HandleFunc("GET /api/expenses/page", h.page)
	mux.HandleFunc("POST /api/expenses", h.create)
	mux.HandleFunc("DELETE /api/expenses/{id}", h.remove)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, err error) {
	log.Println(err)
	http.Error(w, "server error", http.StatusInternalServerError)
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	list, err := h.store.List(r.Context())
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// page serves GET /api/expenses/page?page=1&pageSize=10&from=&to=&category=
func (h *Handler) page(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, err1 := strconv.Atoi(q.Get("page"))
	size, err2 := strconv.Atoi(q.Get("pageSize"))
	if err1 != nil || err2 != nil || page < 1 || page > 1_000_000 || size < 1 || size > 100 {
		http.Error(w, "invalid page or pageSize", http.StatusBadRequest)
		return
	}
	f := Filter{From: q.Get("from"), To: q.Get("to"), Category: q.Get("category")}
	for _, date := range []string{f.From, f.To} {
		if _, err := time.Parse("2006-01-02", date); date != "" && err != nil {
			http.Error(w, "date must be YYYY-MM-DD", http.StatusBadRequest)
			return
		}
	}
	result, err := h.store.Page(r.Context(), f, size, (page-1)*size)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var e Expense
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&e); err != nil {
		http.Error(w, "invalid JSON", http.StatusBadRequest)
		return
	}
	e.Description = strings.TrimSpace(e.Description)
	if msg := validate(e); msg != "" {
		http.Error(w, msg, http.StatusBadRequest)
		return
	}
	if err := h.store.Create(r.Context(), &e); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, e)
}

func (h *Handler) remove(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		http.Error(w, "invalid id", http.StatusBadRequest)
		return
	}
	if err := h.store.Delete(r.Context(), id); err != nil {
		fail(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
