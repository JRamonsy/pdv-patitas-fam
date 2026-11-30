import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import pg from "pg";

const { Client } = pg;

function createPassword() {
  return `${randomBytes(9).toString("base64url")}!7a`;
}

const accounts = [
  {
    id: "user_admin",
    username: "admin",
    displayName: "Administrador Patitas FAM",
    role: "admin",
    storeId: null,
    password: process.env.ADMIN_INITIAL_PASSWORD || createPassword(),
  },
  {
    id: "user_julian",
    username: "julian.carrillo",
    displayName: "Patitas FAM Julian Carrillo",
    role: "seller",
    storeId: "store_julian_carrillo",
    password: process.env.JULIAN_INITIAL_PASSWORD || createPassword(),
  },
  {
    id: "user_tercera",
    username: "tercera.grande",
    displayName: "Patitas FAM Tercera Grande",
    role: "seller",
    storeId: "store_tercera_grande",
    password: process.env.TERCERA_INITIAL_PASSWORD || createPassword(),
  },
];

const client = new Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const created = [];
try {
  await client.query("BEGIN");

  for (const account of accounts) {
    const existing = await client.query('SELECT "id" FROM "User" WHERE "id" = $1', [account.id]);
    if (existing.rowCount) continue;

    const passwordHash = await bcrypt.hash(account.password, 12);
    await client.query(
      `INSERT INTO "User" ("id", "username", "displayName", "passwordHash", "role", "storeId", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)`,
      [account.id, account.username, account.displayName, passwordHash, account.role, account.storeId],
    );
    created.push({ username: account.username, password: account.password, role: account.role });
  }

  await client.query(
    `UPDATE "Sale"
     SET "soldById" = 'user_julian'
     WHERE "storeId" = 'store_julian_carrillo' AND "soldById" IS NULL`,
  );

  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}

if (created.length) {
  console.log("CREDENCIALES_INICIALES");
  console.log(JSON.stringify(created, null, 2));
} else {
  console.log("Las cuentas iniciales ya existen; no se modificaron sus credenciales.");
}
