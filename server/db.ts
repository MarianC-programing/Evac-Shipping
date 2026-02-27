import { drizzle } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import * as schema from '../shared/schema';

// Esta es la solución para el error __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Conexión a la base de datos usando una ruta segura
const sqlite = new Database(resolve(__dirname, '../data/evac-test.sqlite'));
export const db = drizzle(sqlite, { schema });

// Nota: Hemos quitado la función migrate() de aquí para evitar el error 500
// ya que sincronizamos manualmente con 'npx drizzle-kit push'
