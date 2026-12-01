import { relative } from "node:path";

import { config } from "dotenv";
import { Client } from "pg";

const ROLE_NAME = /^[a-z_][a-z0-9_]*$/;

type LoginRole = {
  envPrefix: string;
  attributes: string;
  memberOf: string;
};

export async function upsertLoginRole({
  envPrefix,
  attributes,
  memberOf,
}: LoginRole) {
  config({ path: ".env.local" });
  config();
  const name = process.env[`${envPrefix}_ROLE_NAME`];
  const password = process.env[`${envPrefix}_ROLE_PASSWORD`];
  if (!name || !ROLE_NAME.test(name) || !password) {
    console.error(
      `usage: ${envPrefix}_ROLE_NAME=<name> ${envPrefix}_ROLE_PASSWORD=<secret> tsx ${relative(process.cwd(), process.argv[1] ?? "")}`,
    );
    process.exitCode = 2;
    return;
  }
  const client = new Client({
    connectionString: process.env.DATABASE_URL_OWNER,
  });
  await client.connect();
  try {
    const exists = await client.query(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [name],
    );
    const secret = client.escapeLiteral(password);
    const statement =
      exists.rowCount === 0
        ? `CREATE ROLE ${name} LOGIN PASSWORD ${secret} ${attributes} IN ROLE ${memberOf}`
        : `ALTER ROLE ${name} LOGIN PASSWORD ${secret} ${attributes}`;
    await client.query(statement);
    if (exists.rowCount !== 0)
      await client.query(`GRANT ${memberOf} TO ${name}`);
    console.log(`role ${name} ready as a member of ${memberOf}`);
  } finally {
    await client.end();
  }
}
