import { sql } from "drizzle-orm";
import { ledger_transactions as tx } from "@/lib/db/schema";
import { forUser } from "@/lib/db/scope";
import { suggestionKey, type EntrySuggestion } from "@/lib/entrySuggestions";
import { fromMinor } from "@/lib/ledger/amounts";
import { MAX_TAGS_PER_TRANSACTION } from "@/lib/tags";
import { getScaleOf } from "./cryptoAssets";

export async function noteMatches(
  userId: string,
  input: string,
): Promise<EntrySuggestion[]> {
  const query = suggestionKey(input);
  if (!query) return [];
  const scaleOf = await getScaleOf();
  const [row] = await forUser(userId)
    .select({
      matches: sql<EntrySuggestion[]>`(
 with notes as (
 select t.id,t.note,t.tags,t.occurred_at,t.occurred_on,
 lower(trim(regexp_replace(regexp_replace(normalize(translate(t.note,'đĐ','dd'),NFD),'[̀-ͯ]','','g'),'[[:space:]]+',' ','g'))) as key
 from ledger_transactions t where t.user_id=${userId} and t.note is not null
 ), candidates as (
 select n.*,f.amount,f.currency,f.source,f.kind,coalesce(r.synced,false) synced
 from notes n cross join lateral (
 select
 max(e.amount) filter(where a.kind='asset' and e.role in ('amount','withdrawal')) amount,
 max(a.currency) filter(where a.kind='asset' and e.role in ('amount','withdrawal')) currency,
 max(a.key) filter(where a.kind='asset' and e.role in ('amount','withdrawal')) source,
 case when bool_or(a.kind='expense' and a.key<>'fees') then 'expense'
 when bool_or(a.kind='income') then 'income'
 when bool_or(a.kind='expense') and not bool_or(a.kind='bridge') and count(distinct a.key) filter(where a.kind='asset')=1 then 'expense' end kind
 from ledger_entries e join ledger_accounts a on a.id=e.account_id and a.user_id=e.user_id
 where e.user_id=${userId} and e.transaction_id=n.id
 having count(*) filter(where a.kind='asset' and e.role in ('amount','withdrawal'))=1
 and not bool_or(a.kind in ('pending','transit') or (a.kind='equity' and a.key='opening-balance'))
 ) f cross join lateral (
 select bool_or(external_id !~ '^(ss|reminder|opening):') synced,
 bool_or(external_id !~ ':' or external_id ~ '^(csv|transfer|exchange|withdrawal):') invalid
 from ledger_external_ids where user_id=${userId} and transaction_id=n.id
 and external_id !~ '^(transferfee|manualfee):|:fee$'
 ) r
 where strpos(n.key,${query})>0 and f.kind is not null and not coalesce(r.invalid,false)
 and not (coalesce(r.synced,false) and n.note ~* '^[[:space:]]*bybit\\M')
 ), ranked as (
 select *,count(*) over(partition by key) as count,max(occurred_at) over(partition by key) latest,
 row_number() over(partition by key order by synced,occurred_at desc,occurred_on desc,id desc) rn
 from candidates
 )
 select jsonb_agg(to_jsonb(picks)) from (
 select key,note,tags,kind,source,currency,case when synced then null else abs(amount) end amount,count
 from ranked where rn=1 order by case when key=${query} then 0 when starts_with(key,${query}) then 1 when strpos(key,' '||${query})>0 then 2 else 3 end,count desc,latest desc,occurred_on desc,id desc limit 4
 ) picks)`,
    })
    .from(tx)
    .limit(1);
  return (row?.matches ?? []).map((m) => ({
    ...m,
    note: m.note.trim(),
    tags: m.tags.slice(0, MAX_TAGS_PER_TRANSACTION),
    amount: m.amount === null ? null : fromMinor(m.amount, scaleOf(m.currency)),
  }));
}
