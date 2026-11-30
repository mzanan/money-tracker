import { upsertLoginRole } from "./lib/loginRole";

upsertLoginRole({
  envPrefix: "BACKUP",
  attributes: "NOSUPERUSER BYPASSRLS",
  memberOf: "pg_read_all_data",
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
