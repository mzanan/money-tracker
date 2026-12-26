import assert from "node:assert/strict";
import { getLedgerData } from "../src/lib/data/ledgerMovements";
import { cashWithdrawalSourcesByUsage } from "../src/lib/filters";
import { noteMatches } from "../src/lib/data/noteMatches";
import { historyPage } from "../src/lib/data/historyPage";
import {
  buildEntrySuggestions,
  matchEntrySuggestions,
} from "../src/lib/entrySuggestions";
import { accountCardBalances } from "../src/lib/ledger/accountCards";
import {
  monthMovements,
  periodTotals,
  scopedMovements,
  linesInMonth,
} from "../src/lib/ledger/scope";
import { forUser } from "../src/lib/db/scope";
import { listTransactionTags } from "../src/lib/data/ledgerReads";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";

import { join } from "node:path";

import { getTableConfig } from "drizzle-orm/pg-core";
import { schema, pool } from "../src/lib/db";
import { monthlyLedger } from "../src/lib/data/monthlyLedger";

import EmbeddedPostgres from "embedded-postgres";
import { Pool } from "pg";

const OWNER = "postgres";
const APP = "app_test";
const DATABASE = "money_tracker_test";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function setup() {
  const dir = mkdtempSync(join(tmpdir(), "money-tracker-pg-"));
  const port = await freePort();
  const server = new EmbeddedPostgres({
    databaseDir: dir,
    initdbFlags: ["--encoding=UTF8"],
    user: OWNER,
    password: OWNER,
    port,
    persistent: false,
    onLog: () => {},
  });
  await server.initialise();
  await server.start();
  await server.createDatabase(DATABASE);

  const ownerUrl = `postgres://${OWNER}:${OWNER}@localhost:${port}/${DATABASE}`;
  const owner = new Pool({ connectionString: ownerUrl });
  process.env.DATABASE_URL = `postgres://${APP}:${APP}@localhost:${port}/${DATABASE}`;
  const app = pool();
  const clientEnds: Promise<void>[] = [];
  for (const dbPool of [owner, app]) {
    dbPool.on("connect", (client) => {
      clientEnds.push(
        new Promise<void>((resolve) => client.once("end", resolve)),
      );
    });
  }
  try {
    await owner.query(`CREATE ROLE ${APP} LOGIN PASSWORD '${APP}'`);
    for (const table of [
      schema.ledger_accounts,
      schema.ledger_entries,
      schema.ledger_transactions,
      schema.ledger_external_ids,
      schema.accounts,
      schema.user_settings,
      schema.crypto_assets,
      schema.fx_rates_daily,
    ]) {
      const { name, columns } = getTableConfig(table);
      await owner.query(
        `CREATE TABLE ${name} (${columns.map((c) => '"' + c.name + '" ' + c.getSQLType()).join(",")}); GRANT SELECT ON ${name} TO ${APP}`,
      );
      if (columns.some((c) => c.name === "user_id"))
        await owner.query(
          `ALTER TABLE ${name} ENABLE ROW LEVEL SECURITY; CREATE POLICY tenant ON ${name} USING(user_id=current_setting('app.user_id',true))`,
        );
    }
    await owner.query(`create index on ledger_entries(transaction_id);
 create index on ledger_transactions(user_id,occurred_on);
 create index on ledger_external_ids(transaction_id);
 create unique index on fx_rates_daily(date);
 insert into ledger_accounts(id,user_id,kind,key,currency) values ('a','u','asset','cash','USD'),('e','u','expense','food','USD');
 insert into crypto_assets(code,scale) values ('USDT',6);
  insert into fx_rates_daily(date,rates) select date '2020-01-01'+i,'{"USD":1}' from generate_series(0,2500) i;`);
    let rows = 0,
      bytes = 0,
      queries = 0,
      maxQueryMs = 0,
      sumQueryMs = 0;
    app.on("connect", (client) => {
      const query = client.query.bind(client);
      function record(result: { rows?: unknown[] }, start: number) {
        const ms = performance.now() - start;
        queries += 1;
        maxQueryMs = Math.max(maxQueryMs, ms);
        sumQueryMs += ms;
        if (result?.rows) {
          rows += result.rows.length;
          bytes += Buffer.byteLength(JSON.stringify(result.rows));
        }
      }
      Object.assign(client, {
        query: (...args: unknown[]) => {
          const start = performance.now();
          const cb = args.at(-1);
          if (typeof cb === "function") {
            args[args.length - 1] = (
              err: unknown,
              result: { rows?: unknown[] },
            ) => {
              record(result, start);
              cb(err, result);
            };
            return Reflect.apply(query, client, args);
          }
          return Promise.resolve(Reflect.apply(query, client, args)).then(
            (result) => {
              record(result, start);
              return result;
            },
          );
        },
      });
    });
    let reference = { rows: 0, bytes: 0, queries: 0 };
    for (const { n, visible, history } of [
      { n: 100, visible: 12, history: "old" },
      { n: 10000, visible: 12, history: "old" },
      { n: 10000, visible: 12, history: "previous" },
      { n: 10000, visible: 12, history: "lookback" },
      { n: 10000, visible: 12, history: "distinct" },
      { n: 10000, visible: 12, history: "unicode" },
      { n: 10000, visible: 12, history: "mixed" },
      { n: 0, visible: 0, history: "old" },
      { n: 100, visible: 0, history: "old" },
      { n: 10000, visible: 0, history: "old" },
    ] as const) {
      await owner.query(`truncate ledger_transactions,ledger_entries;
    insert into ledger_transactions(id,user_id,occurred_on,occurred_at,note,tags)
    select i::text,'u',
      case when i<=${visible} then date '2026-12-01'+i
        when '${history}'='old' then date '2020-01-01'+(i%1800)
        when '${history}'='previous' then date '2026-11-01'+(i%28)
        else date '2026-09-01'+(i%91) end,
      '2020-01-01',
      case when i<=${visible} then 'Food'
        when '${history}'='mixed' and i in (13,45) then 'Rent'
        when '${history}' in ('unicode','mixed') and i=21 then 'Café'
        when '${history}' in ('distinct','mixed','unicode') then 'Purchase ' || i
        else 'Food' end,'[]'
    from generate_series(1,${n}) i;
    insert into ledger_entries(id,user_id,transaction_id,account_id,currency,role,amount,occurred_on)
    select id||k,user_id,id,k,'USD','amount',(case when k='a' then -1 else 1 end)*
      (case when note='Rent' then 50000
        when '${history}'='lookback' and id::int>${visible} then 100+id::int%19
        else 100 end),occurred_on
    from ledger_transactions cross join unnest(array['a','e']) k;
    analyze;`);
      let fullBytes = 0;
      for (const mode of ["before", "after"])
        for (let i = 0; i < 3; i++) {
          rows = bytes = queries = maxQueryMs = sumQueryMs = 0;
          const start = performance.now(),
            cpu = process.cpuUsage();
          const data =
            mode === "before"
              ? await getLedgerData("u", "2026-12-25")
              : await monthlyLedger("u", "2026-12-25", "2026-12");
          const ms = performance.now() - start,
            used = process.cpuUsage(cpu);
          if (mode === "before") fullBytes = bytes;
          else {
            assert.equal(data.movements.length, visible);
            if (history === "old" && n === 10000 && visible === 12)
              reference = { rows, bytes, queries };
            if (history !== "old") {
              const adjacent =
                history === "previous" ? [] : ["2026-11-29", "2026-11-30"];
              assert.ok("adjacentActivityDates" in data);
              assert.deepEqual(data.adjacentActivityDates, adjacent);
              assert.equal(rows, reference.rows + adjacent.length);
              assert.equal(queries, reference.queries);
              assert.ok(bytes < 2 * reference.bytes);
              assert.ok(bytes < fullBytes / 10);
            }
          }
          console.log(
            JSON.stringify({
              mode,
              history,
              n,
              visible,
              i,
              queries,
              sumQueryMs: sumQueryMs.toFixed(1),
              maxQueryMs: maxQueryMs.toFixed(1),
              rows,
              bytes,
              json: Buffer.byteLength(JSON.stringify(data)),
              ms: ms.toFixed(1),
              cpu: (used.user + used.system) / 1000,
            }),
          );
        }
    }
    await checkReads(owner);
  } finally {
    await owner.end();
    await app.end();
    await Promise.all(clientEnds);
    await server.stop();
    rmSync(dir, { recursive: true, force: true });
  }
}
setup().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

async function checkReads(owner: Pool) {
  const today = "2026-12-25";
  const filter = { source: "cash", flow: "expense" as const, min: 1 };
  const first = await historyPage("u", today, "USD", filter, null);
  assert.ok(first.next && first.matches.length > 0);
  const second = await historyPage("u", today, "USD", filter, first.next);
  assert.ok(
    second.matches.length > 0 &&
      !second.matches.some((id) => first.matches.includes(id)),
  );
  assert.equal((await noteMatches("u", "foo"))[0].count, 10000);
  await owner.query(`truncate ledger_transactions,ledger_entries;
 insert into ledger_accounts(id,user_id,kind,key,currency) values
 ('b','u','asset','bank','USD'),('c','u','asset','euro','EUR'),('f','u','expense','food','EUR'),('x','v','asset','other','USD'),('y','v','expense','food','USD');
 insert into fx_rates_daily(date,rates) values ('2026-10-01','{"USD":1,"EUR":0.8}'),('2026-12-02','{"USD":1,"EUR":0.9}'),('2026-12-25','{"USD":1}') on conflict (date) do update set rates=excluded.rates;
 insert into ledger_transactions(id,user_id,occurred_on,occurred_at,note,tags,budget_month) values
 ('out','u','2026-12-01','2026-12-01','Café','["Trip"]','2027-01'),
 ('in','u','2026-10-01','2026-10-01','Café','["Food"]','2026-12'),
 ('transfer','u','2026-11-30','2026-11-30','Transfer','[]',null),
 ('old','u','2020-01-05','2020-01-05','Cafe','[]',null),
 ('private','v','2026-12-01','2026-12-01','Private','["Secret"]',null);
 insert into ledger_entries(id,user_id,transaction_id,account_id,currency,role,amount,occurred_on)
 select t.id||a.id,t.user_id,t.id,a.id,a.currency,'amount',case when a.kind='expense' or a.id='b' then 150 else -150 end,
 case when t.id='transfer' and a.id='b' then date '2026-12-01' else t.occurred_on end
 from ledger_transactions t join ledger_accounts a on t.user_id=a.user_id where
 (t.id in ('out','in') and a.id in ('c','f')) or (t.id='transfer' and a.id in ('a','b')) or (t.id='old' and a.id in ('a','e')) or t.id='private';`);
  const calendar = await monthlyLedger("u", today, "2030-01");
  assert.equal(calendar.yearMonth, "2030-01");
  assert.equal(calendar.newest, "2027-01");
  const client = await pool().connect();
  try {
    await client.query("begin");
    await client.query("select set_config('app.user_id','v',true)");
    assert.deepEqual(
      (await client.query("select id from ledger_transactions")).rows,
      [{ id: "private" }],
    );
    await client.query("rollback");
    assert.equal(
      (await client.query("select id from ledger_transactions")).rowCount,
      0,
    );
  } finally {
    client.release();
  }
  const legacy = await getLedgerData("u", today);
  const monthly = await monthlyLedger("u", today, "2026-12");
  for (const month of ["0001-01", "0001-02", "9999-12"]) {
    const edge = await monthlyLedger("u", today, month);
    assert.equal(edge.yearMonth, month);
    assert.deepEqual(edge.movements, []);
  }
  assert.equal(monthly.movements.length, 4);
  assert.deepEqual(monthly.recentTags, ["Trip", "Food"]);
  assert.deepEqual(
    (await listTransactionTags("u"))[0].tags,
    monthly.recentTags,
  );
  assert.deepEqual(
    await noteMatches("u", "cafe"),
    matchEntrySuggestions(buildEntrySuggestions(legacy.movements), "cafe"),
  );
  assert.deepEqual(await noteMatches("v", "cafe"), []);
  assert.deepEqual(monthly.ratesByDate[today], { USD: 1, EUR: 0.9 });
  const options = {
    sources: monthly.sources,
    accountCurrencies: {},
    baseCurrency: "USD",
    asOf: today,
    heldSources: new Set(["bank"]),
  };
  const currentBalances = accountCardBalances({ ...options, ...legacy });
  const pages = await Promise.all(
    ["2026-10", "2026-11", "2026-12", "2027-01"].map((month) =>
      monthlyLedger("u", today, month),
    ),
  );
  for (const page of pages) {
    assert.deepEqual(
      page.withdrawalSources,
      cashWithdrawalSourcesByUsage(page.sources, legacy.movements),
    );
    assert.deepEqual(
      accountCardBalances({
        ...options,
        sources: page.sources,
        movements: page,
        ratesByDate: page.ratesByDate,
      }),
      currentBalances,
    );
  }
  for (const source of ["all", "cash", "bank", "euro"]) {
    const views = pages.map((page) => {
      const ym = page.yearMonth;
      function view(data: typeof legacy) {
        const rows = scopedMovements(data.movements, source);
        const list = monthMovements(rows, source, ym);
        return {
          list,
          totals: periodTotals(
            source === "all" ? list : linesInMonth(rows, ym),
            source,
            "USD",
            data.ratesByDate,
          ),
        };
      }
      const actual = view(page);
      assert.deepEqual(actual, view(legacy));
      return actual;
    });
    assert.ok(views.some(({ list }) => list.length > 0));
    assert.ok(views.some(({ list }) => list.length === 0));
    assert.ok(new Set(views.map(({ totals }) => totals.net)).size > 1);
  }
  await owner.query(`insert into ledger_external_ids(user_id,origin,external_id,transaction_id) values
 ('u','bank','csv:test','old'),('u','bybit','bybit:one','out'),('u','manual','ss:two','in');
 insert into ledger_accounts(id,user_id,kind,key,currency) values ('t','u','transit','in-transit','USD');
 insert into ledger_transactions(id,user_id,occurred_on,occurred_at,note,tags,transit_destination) values ('pending','u','2022-01-01','2022-01-01','Pending','[]','bank');
 insert into ledger_entries(id,user_id,transaction_id,account_id,currency,role,amount,occurred_on) values
 ('p1','u','pending','t','USD','amount',200,'2022-01-01'),('p2','u','pending','a','USD','amount',-200,'2022-01-01')`);
  const changed = await monthlyLedger("u", today, "2026-12");
  assert.ok(changed.movements.some((m) => m.id === "pending"));
  assert.deepEqual(changed.csvSources, ["bank"]);
  assert.deepEqual(
    await noteMatches("u", "ca"),
    matchEntrySuggestions(
      buildEntrySuggestions((await getLedgerData("u", today)).movements),
      "ca",
    ),
  );
  const reads = await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      monthlyLedger(i % 2 ? "u" : "v", today, "2026-12"),
    ),
  );
  reads.forEach((data, i) =>
    assert.equal(
      data.movements.some((m) => m.id === "private"),
      !(i % 2),
    ),
  );
  await forUser("u").snapshot(async (scope) => {
    const before = await scope.selectFrom(schema.ledger_transactions);
    await owner.query(
      "update ledger_transactions set note='Changed' where id='in'",
    );
    assert.deepEqual(
      await scope.selectFrom(schema.ledger_transactions),
      before,
    );
  });
  assert.ok(
    (await monthlyLedger("u", today, "2026-12")).movements.some(
      (m) => m.note === "Changed",
    ),
  );
  await owner.query(`insert into accounts(id,user_id,source,label,currency,purpose,expected_on)
      values ('held','u','bank','Deposit','USD','deposit','2027-01-05'),
      ('empty','u','unused','Travel','["EUR","VND"]',null,null),
      ('private-account','v','bank','Private','JPY','loan',null);
    update fx_rates_daily set rates='{"USD":1,"EUR":0.9,"VND":25000,"JPY":155}'
      where date='2026-12-25'`);
  const combined = await monthlyLedger("u", today, "2026-12", [
    "bank",
    "bybit",
  ]);
  assert.deepEqual(combined.sources, [
    "bank",
    "bybit",
    "cash",
    "euro",
    "unused",
  ]);
  assert.deepEqual(combined.accountMetadata, {
    labels: { bank: "Deposit", unused: "Travel" },
    currencies: { bank: ["USD"], unused: ["EUR", "VND"] },
    held: { bank: { purpose: "deposit", expectedOn: "2027-01-05" } },
  });
  assert.deepEqual(combined.ratesByDate[today], {
    USD: 1,
    EUR: 0.9,
    VND: 25000,
  });
  await owner.query(`update accounts set purpose=null, expected_on=null
    where user_id='u' and source='bank'`);
  assert.deepEqual(
    (await monthlyLedger("u", today, "2026-12")).accountMetadata.held,
    {},
  );
  console.log(
    "Monthly parity, paging, suggestions, RLS, accounts and concurrent reads passed",
  );
}
