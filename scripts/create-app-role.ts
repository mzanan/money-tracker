import { upsertLoginRole } from "./lib/loginRole";

upsertLoginRole({
  envPrefix: "APP",
  attributes: "NOSUPERUSER NOBYPASSRLS",
  memberOf: "app_rw",
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
