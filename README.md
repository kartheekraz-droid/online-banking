# Graystone Bank: online banking simulation

A React website with a Node.js (Express) API. All money is pretend.

## Run it

Needs Node.js 24 or newer.

```
npm install
npm run dev
```

Open http://localhost:5173 and sign in with:

| Email | Password |
| --- | --- |
| demo@bank.test | demo1234 |
| priya@bank.test | demo1234 |

To try a transfer, sign in as Priya to copy an account number, then send money from Demo.

## Other commands

- `npm test` runs the API tests
- `npm run build` then `npm start` serves the finished site from http://localhost:4000

## Where things are

- `backend/app.js`: API routes and validation
- `backend/db.js`: database tables, demo data, balance updates
- `backend/billers.js`: the list of billers
- `frontend/src/pages`: one file per page
- `frontend/src/styles.css`: colours are at the top

Data is saved in `backend/bank.db`. Stop the server and delete that file to start fresh.
# online-banking
