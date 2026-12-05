import { defineConfig } from "drizzle-kit";

// libSQL (Thay doi kien truc so 2, SPEC-WEB Muc 2): schema/migration van la
// dialect SQLite tuong thich libSQL. db:generate chi can schema; ket noi chay
// that khai qua DATABASE_URL / DATABASE_AUTH_TOKEN (xem src/lib/db/index.ts).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: "./.data/data.db" },
});
