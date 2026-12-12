import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import mysql, { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
type CandleShape = 'classic' | 'square' | 'heart' | 'star' | 'lantern' | 'spiral' | 'chalice';
type CandleColorId = 'amber' | 'crimson' | 'ivory' | 'emerald' | 'sky' | 'violet' | 'rose';
type CandleRecord = { id: string; name: string; wish: string; shape: CandleShape; color: CandleColorId; isMine: boolean; isLit: boolean; pathOrder: number; createdAt: string };
type CandleRow = RowDataPacket & { id: string; name: string; wish: string; shape: CandleShape; color: CandleColorId; user_id: number; is_lit: number; path_order: number; created_at: Date | string };

const VALID_SHAPES: CandleShape[] = ['classic', 'square', 'heart', 'star', 'lantern', 'spiral', 'chalice'];
const VALID_COLORS: CandleColorId[] = ['amber', 'crimson', 'ivory', 'emerald', 'sky', 'violet', 'rose'];
const DATA_FILE = path.resolve(__dirname, 'data', 'velitas.json');
const DB_MARKER_FILE = path.resolve(__dirname, 'data', '.mysql-initialized');
const LOCAL_MINE_ID = 'local_mine';
let pool: Pool | null = null;

const SEED_CANDLES: Omit<CandleRecord, 'isMine'>[] = [
  { id: 'c1', name: 'Abuela Rosa', wish: 'Salud y paz en el hogar', shape: 'lantern', color: 'amber', isLit: false, pathOrder: 1, createdAt: '2026-12-07T18:01:00.000Z' },
  { id: 'c2', name: 'Mateo', wish: 'Alegría para toda la familia', shape: 'classic', color: 'crimson', isLit: false, pathOrder: 2, createdAt: '2026-12-07T18:02:00.000Z' },
  { id: 'c3', name: 'Camila', wish: 'Nuevos sueños cumplidos', shape: 'star', color: 'ivory', isLit: false, pathOrder: 3, createdAt: '2026-12-07T18:03:00.000Z' },
  { id: 'c4', name: 'Familia Gómez', wish: 'Unión en cada diciembre', shape: 'lantern', color: 'emerald', isLit: false, pathOrder: 4, createdAt: '2026-12-07T18:04:00.000Z' },
  { id: 'c5', name: 'Sebastián', wish: 'Camino lleno de luz', shape: 'spiral', color: 'sky', isLit: false, pathOrder: 5, createdAt: '2026-12-07T18:05:00.000Z' },
  { id: 'c6', name: 'Valeria', wish: 'Esperanza y gratitud', shape: 'chalice', color: 'rose', isLit: false, pathOrder: 6, createdAt: '2026-12-07T18:06:00.000Z' },
  { id: 'c7', name: 'Don Carlos', wish: 'Trabajo y prosperidad', shape: 'classic', color: 'amber', isLit: false, pathOrder: 7, createdAt: '2026-12-07T18:07:00.000Z' },
  { id: 'c8', name: 'Lucía', wish: 'Paz para nuestra ciudad', shape: 'star', color: 'violet', isLit: false, pathOrder: 8, createdAt: '2026-12-07T18:08:00.000Z' },
  { id: 'c9', name: 'Andrés', wish: 'Abrazos sinceros', shape: 'spiral', color: 'crimson', isLit: false, pathOrder: 9, createdAt: '2026-12-07T18:09:00.000Z' },
  { id: 'c10', name: 'Sofía', wish: 'Estrellas en cada noche', shape: 'lantern', color: 'ivory', isLit: false, pathOrder: 10, createdAt: '2026-12-07T18:10:00.000Z' },
  { id: 'c11', name: 'Daniela', wish: 'Armonía y amor', shape: 'chalice', color: 'emerald', isLit: false, pathOrder: 11, createdAt: '2026-12-07T18:11:00.000Z' },
  { id: 'c12', name: 'Nicolás', wish: 'Fuerza y sabiduría', shape: 'classic', color: 'sky', isLit: false, pathOrder: 12, createdAt: '2026-12-07T18:12:00.000Z' },
  { id: 'c13', name: 'Mariana', wish: 'Felicidad compartida', shape: 'star', color: 'rose', isLit: false, pathOrder: 13, createdAt: '2026-12-07T18:13:00.000Z' },
];

const dbConfig = () => ({ host: process.env.MYSQL_HOST || '127.0.0.1', port: Number(process.env.MYSQL_PORT || 3306), user: process.env.MYSQL_USER || 'root', password: process.env.MYSQL_PASSWORD || '', database: process.env.MYSQL_DATABASE || 'dia_velitas' });
const sessionId = (req: express.Request) => (typeof req.header('x-user-id') === 'string' && req.header('x-user-id')!.length > 10 ? req.header('x-user-id')! : `guest_${crypto.randomUUID()}`);
const setSessionHeader = (res: express.Response, id: string) => res.setHeader('x-user-id', id);

async function initDatabase(): Promise<void> {
  const config = dbConfig();
  const bootstrap = await mysql.createPool({ host: config.host, port: config.port, user: config.user, password: config.password, connectionLimit: 2 });
  await bootstrap.query(`CREATE DATABASE IF NOT EXISTS \`${config.database.replace(/[^a-zA-Z0-9_]/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await bootstrap.end();
  pool = mysql.createPool({ ...config, waitForConnections: true, connectionLimit: 10, queueLimit: 0 });
  await pool.query(`CREATE TABLE IF NOT EXISTS users (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, session_id VARCHAR(100) NOT NULL UNIQUE, display_name VARCHAR(80) NOT NULL DEFAULT 'Visitante', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS candles (id VARCHAR(80) PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, name VARCHAR(80) NOT NULL, wish VARCHAR(255) NOT NULL, shape VARCHAR(20) NOT NULL DEFAULT 'classic', color VARCHAR(20) NOT NULL DEFAULT 'amber', is_lit TINYINT(1) NOT NULL DEFAULT 0, path_order INT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, CONSTRAINT fk_candle_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE, INDEX idx_candles_order (path_order)) ENGINE=InnoDB`);
  const [countRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM candles');
  if (Number(countRows[0].total) === 0 && !fs.existsSync(DB_MARKER_FILE)) {
    await migrateJsonOrSeed();
    fs.mkdirSync(path.dirname(DB_MARKER_FILE), { recursive: true });
    fs.writeFileSync(DB_MARKER_FILE, new Date().toISOString(), 'utf8');
  }
}

function readJsonCandles(): CandleRecord[] {
  try { if (fs.existsSync(DATA_FILE)) { const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); if (Array.isArray(parsed)) return parsed; } } catch { /* seed below */ }
  return [];
}

function writeJsonCandles(candles: CandleRecord[]): void {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(candles, null, 2), 'utf8');
}

async function migrateJsonOrSeed(): Promise<void> {
  if (!pool) return;
  const source = readJsonCandles();
  const candles = source.length ? source : SEED_CANDLES;
  for (const candle of candles) {
    const session = `import_${candle.id}`;
    await pool.execute<ResultSetHeader>('INSERT IGNORE INTO users (session_id, display_name) VALUES (?, ?)', [session, candle.name]);
    const [userRows] = await pool.execute<RowDataPacket[]>('SELECT id FROM users WHERE session_id = ?', [session]);
    await pool.execute('INSERT IGNORE INTO candles (id, user_id, name, wish, shape, color, is_lit, path_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [candle.id, userRows[0].id, candle.name, candle.wish, VALID_SHAPES.includes(candle.shape) ? candle.shape : 'classic', VALID_COLORS.includes(candle.color) ? candle.color : 'amber', candle.isLit ? 1 : 0, candle.pathOrder, candle.createdAt]);
  }
}

async function ensureUser(id: string, displayName: string): Promise<number> {
  if (!pool) throw new Error('MySQL no está disponible');
  await pool.execute('INSERT INTO users (session_id, display_name) VALUES (?, ?) ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)', [id, displayName || 'Visitante']);
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT id FROM users WHERE session_id = ?', [id]);
  return Number(rows[0].id);
}

async function listCandles(userSession: string): Promise<CandleRecord[]> {
  if (!pool) {
    return readJsonCandles().map((candle) => ({ ...candle, isMine: candle.id === LOCAL_MINE_ID || candle.isMine }));
  }
  const userId = await ensureUser(userSession, 'Visitante');
  const [rows] = await pool.query<CandleRow[]>('SELECT id, name, wish, shape, color, user_id, is_lit, path_order, created_at FROM candles ORDER BY path_order ASC');
  return rows.map((row) => ({ id: row.id, name: row.name, wish: row.wish, shape: row.shape, color: row.color, isMine: Number(row.user_id) === userId, isLit: Boolean(row.is_lit), pathOrder: row.path_order, createdAt: new Date(row.created_at).toISOString() }));
}

async function startServer() {
  const app = express();
  app.use(express.json());
  try { await initDatabase(); console.log('MySQL conectado: usuarios y velitas se guardan en dia_velitas.'); } catch (error) { pool = null; console.warn('MySQL no disponible; se usará data/velitas.json temporalmente.', error instanceof Error ? error.message : error); }

  app.get('/api/candles', async (req, res) => { const user = sessionId(req); setSessionHeader(res, user); try { res.json(await listCandles(user)); } catch { res.status(500).json({ error: 'No se pudieron cargar las velitas.' }); } });

  app.post('/api/candles', async (req, res) => {
    const user = sessionId(req); setSessionHeader(res, user);
    const { name, wish, shape, color, isMine } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 32) : '';
    if (!cleanName) return res.status(400).json({ error: 'El nombre de la vela es obligatorio.' });
    const cleanWish = typeof wish === 'string' ? wish.trim().slice(0, 90) : '';
    const cleanShape: CandleShape = VALID_SHAPES.includes(shape) ? shape : 'classic';
    const cleanColor: CandleColorId = VALID_COLORS.includes(color) ? color : 'amber';
    try {
      if (!pool) {
        const candles = readJsonCandles();
        const localCandle: CandleRecord = {
          id: LOCAL_MINE_ID,
          name: cleanName,
          wish: cleanWish || 'Mi luz para este 7 de diciembre',
          shape: cleanShape,
          color: cleanColor,
          isMine: true,
          isLit: true,
          pathOrder: candles.length ? Math.max(...candles.map((candle) => candle.pathOrder)) + 1 : 1,
          createdAt: new Date().toISOString(),
        };
        const index = candles.findIndex((candle) => candle.id === LOCAL_MINE_ID || candle.isMine);
        if (index >= 0) candles[index] = { ...candles[index], ...localCandle };
        else candles.push(localCandle);
        writeJsonCandles(candles);
        return res.status(200).json(await listCandles(user));
      }
      const userId = await ensureUser(user, cleanName);
      if (Boolean(isMine)) {
        const [mine] = await pool.execute<RowDataPacket[]>('SELECT id FROM candles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [userId]);
        if (mine.length) await pool.execute('UPDATE candles SET name = ?, wish = ?, shape = ?, color = ? WHERE id = ?', [cleanName, cleanWish || 'Mi luz para este 7 de diciembre', cleanShape, cleanColor, mine[0].id]);
        else { const [maxRows] = await pool.query<RowDataPacket[]>('SELECT COALESCE(MAX(path_order), 0) AS max_order FROM candles'); await pool.execute('INSERT INTO candles (id, user_id, name, wish, shape, color, is_lit, path_order) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', [`c_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`, userId, cleanName, cleanWish || 'Mi luz para este 7 de diciembre', cleanShape, cleanColor, Number(maxRows[0].max_order) + 1]); }
      }
      res.status(200).json(await listCandles(user));
    } catch { res.status(500).json({ error: 'No se pudo guardar la vela en MySQL.' }); }
  });

  app.patch('/api/candles/:id/light', async (req, res) => { try { if (!pool) throw new Error(); await pool.execute('UPDATE candles SET is_lit = ? WHERE id = ?', [typeof req.body?.isLit === 'boolean' ? (req.body.isLit ? 1 : 0) : 1, req.params.id]); res.json(await listCandles(sessionId(req))); } catch { res.status(500).json({ error: 'No se pudo actualizar la vela.' }); } });
  app.post('/api/candles/light-all', async (req, res) => { try { if (!pool) throw new Error(); await pool.query('UPDATE candles SET is_lit = 1'); res.json(await listCandles(sessionId(req))); } catch { res.status(500).json({ error: 'No se pudieron encender las velitas.' }); } });
  app.post('/api/candles/reset-lights', async (req, res) => { try { if (!pool) throw new Error(); await pool.query('UPDATE candles SET is_lit = 0'); res.json(await listCandles(sessionId(req))); } catch { res.status(500).json({ error: 'No se pudieron reiniciar las velitas.' }); } });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) { const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' }); app.use(vite.middlewares); } else { const distPath = path.resolve(__dirname, 'dist'); app.use(express.static(distPath)); app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html'))); }
  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => console.log(`Noche de Velitas server running on http://localhost:${port}`));
}

startServer().catch((error) => { console.error('No se pudo iniciar el servidor.', error); process.exit(1); });
