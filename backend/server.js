import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDatabase } from './db.js';

const PORT = process.env.PORT || 4000;
const db = openDatabase(fileURLToPath(new URL('./bank.db', import.meta.url)));

createApp(db).listen(PORT, '127.0.0.1', (err) => {
  if (err) throw err;
  console.log(`Banking API running on http://localhost:${PORT}`);
});
