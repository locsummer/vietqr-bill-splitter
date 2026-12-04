import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  postgresClient: postgres.Sql | undefined;
};

function createPostgresClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL chưa được cấu hình. Vui lòng kiểm tra file .env.local hoặc biến môi trường."
    );
  }

  // `prepare: false` là bắt buộc khi kết nối qua Supabase Transaction Pooler (Port 6543)
  return postgres(connectionString, {
    prepare: false,
    max: process.env.NODE_ENV === "production" ? 1 : 10,
  });
}

export function getDb() {
  if (!globalForDb.postgresClient) {
    globalForDb.postgresClient = createPostgresClient();
  }
  return drizzle(globalForDb.postgresClient, { schema });
}

export type Database = ReturnType<typeof getDb>;
