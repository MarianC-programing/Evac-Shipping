import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as schema from "@shared/schema";

export async function getDb() {
  try {
    const Database = (await import('better-sqlite3')).default;
    
    // Crear la base de datos en un directorio con permisos
    const dbPath = './data/evac-test.sqlite';
    
    // Asegurarnos que el directorio existe
    const fs = await import('fs/promises');
    await fs.mkdir('./data', { recursive: true });
    
    const sqlite = new Database(dbPath);
    const db = drizzle(sqlite, { schema });
    
    // Migrar/crear tablas si no existen
    await migrate(db, { migrationsFolder: './drizzle' });
    
    return db;
  } catch (error) {
    console.error('[Database Error]', error);
    throw error;
  }
}