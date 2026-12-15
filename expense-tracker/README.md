# Expense Tracker

A web app for recording and reviewing personal expenses. Add what you spend, find past entries, and see where your money goes.

<h2>🎥 Project Demo</h2>

<video src="https://github.com/user-attachments/assets/3616f74b-899d-4559-a663-fd0cdb5fbf89"
       width="100%"
       controls
       autoplay="false">
</video>

## What the app does

### Add an expense

Each expense has:

| Field | Rules |
|---|---|
| Description | Optional, up to 120 characters |
| Amount | Required, must be greater than 0, up to 2 decimal places |
| Category | Required, up to 50 characters |
| Date | Required, the day the money was spent |

The form checks the values before sending them, and the server checks them again. If something is wrong you see an error message, and a success message appears after a save.

### Browse and filter

- See your expenses in a table
- Filter by **date range** (from and to) and by **category**
- Results are **paginated**, so long lists stay fast and easy to read

### Delete an expense

Remove an entry you no longer need. The list, totals and charts update right away.

### Charts and totals

- **Monthly chart:** spending per month
- **Category chart:** share of spending in each category
- **Daily chart:** spending per day
- **Header totals:** a quick summary of your spending

### Interface

- Light and dark themes, with a toggle button
- Toast messages for success and errors
- If the API cannot be reached, the page shows sample data instead of failing

## Health check

`GET /api/health` returns `ok` when the API is running and can reach the database. Otherwise it returns `503`.

## Documentation

Setup, configuration and deployment are covered in each part's own README:

- [`backend/README.md`](backend/README.md)
- [`frontend/README.md`](frontend/README.md)
- [`database/README.md`](database/README.md)

## Limitations

- There is no login, so everyone who can reach the app sees the same expenses. Do not expose it to the public internet.
- Expenses can be added and deleted, but not edited.
