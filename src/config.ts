import type { MigrationConfig } from "drizzle-orm/migrator";

process.loadEnvFile();

function envOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
}

type APIConfig = {
  fileserverHits: number;
  dbURL: string;
  platform: string;
  polkaKey: string;
};
type DbConfig = {
  dbURL: string;
  migrationConfig: MigrationConfig;
};

type Config = {
  api: APIConfig;
  db: DbConfig;
  secret: string;
};

const migrationConfig: MigrationConfig = {
  migrationsFolder: "./src/db/migrations",
};

export const Config: Config = {
  api: {
    fileserverHits: 0,
    dbURL: envOrThrow("DB_URL"),
    platform: envOrThrow("PLATFORM"),
    polkaKey: envOrThrow("POLKA_KEY"),
  },
  db: {
    dbURL: envOrThrow("DB_URL"),
    migrationConfig,
  },
  secret: envOrThrow("SECRET"),
};