-- ============================================================================
--  027 · Refer and earn: referrals, a server Punya ledger, the daily scratch
--  gift and reward redemptions.
--
--  Punya earned here is a LEDGER, like the wallet (016): append-only, written
--  only by the server, balance = SUM(amount), every entry carries a unique
--  ref_id so nothing can apply twice. The older user_state.punya number is
--  client-writable, so it is never read here and can never be redeemed.
--
--  Every write goes through the security-definer functions below, which only
--  the service role (the API routes) may call. Users can read their own rows.
--  Additive only, apart from one widened check on wallet_ledger.kind so a
--  redeemed reward shows as its own kind in the wallet record.
--  Undo: 027_referrals.down.sql.
-- ============================================================================

-- ── who brought whom ────────────────────────────────────────────────────────
create table if not exists public.referrals (
  id            uuid primary key default gen_random_uuid(),
  referrer_id   uuid not null references auth.users (id) on delete cascade,
  referee_id    uuid not null unique references auth.users (id) on delete cascade, -- referred once, ever
  status        text not null default 'joined' check (status in ('joined', 'rewarded')),
  punya_awarded int  not null default 0,
  created_at    timestamptz not null default now(),
  rewarded_at   timestamptz,
  constraint referrals_not_self check (referrer_id <> referee_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);

alter table public.referrals enable row level security;
drop policy if exists "own referrals read" on public.referrals;
create policy "own referrals read" on public.referrals
  for select to authenticated using (auth.uid() = referrer_id or auth.uid() = referee_id);

-- ── Punya ledger ────────────────────────────────────────────────────────────
create table if not exists public.punya_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  amount     int  not null check (amount <> 0),        -- positive earn, negative spend
  reason     text not null check (reason in ('referral', 'referral_welcome', 'daily_gift', 'redeem', 'adjust')),
  ref_id     text not null unique,                     -- referral:<id> / welcome:<id> / gift:<user>:<day> / redeem:<id>
  created_at timestamptz not null default now()
);
create index if not exists punya_ledger_user_idx on public.punya_ledger (user_id, created_at desc);

alter table public.punya_ledger enable row level security;
drop policy if exists "own punya read" on public.punya_ledger;
create policy "own punya read" on public.punya_ledger
  for select to authenticated using (auth.uid() = user_id);

-- Spends take a per-user lock, re-sum, and refuse to go below zero (the same
-- guard the wallet has in 022).
create or replace function public.punya_guard_non_negative()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  bal bigint;
begin
  if new.amount >= 0 then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('punya:' || new.user_id::text));
  select coalesce(sum(amount), 0) into bal from public.punya_ledger where user_id = new.user_id;
  if bal + new.amount < 0 then
    raise exception 'punya_insufficient: balance % cannot cover %', bal, -new.amount;
  end if;
  return new;
end;
$$;

drop trigger if exists punya_non_negative on public.punya_ledger;
create trigger punya_non_negative
  before insert on public.punya_ledger
  for each row execute function public.punya_guard_non_negative();

create or replace function public.punya_balance(p_user uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)::int from public.punya_ledger where user_id = p_user;
$$;

-- ── today's scratch gift: one row per person per IST day ────────────────────
create table if not exists public.daily_gifts (
  user_id     uuid not null references auth.users (id) on delete cascade,
  day         date not null,                           -- the calendar day in IST
  amount      int  not null check (amount between 1 and 100),
  revealed_at timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.daily_gifts enable row level security;
drop policy if exists "own gifts read" on public.daily_gifts;
create policy "own gifts read" on public.daily_gifts
  for select to authenticated using (auth.uid() = user_id);

-- ── rewards bought with Punya ───────────────────────────────────────────────
create table if not exists public.redemptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  reward_id     text not null,                         -- an id from lib/referral-rewards.ts
  cost          int  not null check (cost > 0),
  wallet_rupees int  not null default 0 check (wallet_rupees >= 0),
  status        text not null default 'granted' check (status in ('granted')),
  created_at    timestamptz not null default now()
);
create index if not exists redemptions_user_idx on public.redemptions (user_id, created_at desc);

alter table public.redemptions enable row level security;
drop policy if exists "own redemptions read" on public.redemptions;
create policy "own redemptions read" on public.redemptions
  for select to authenticated using (auth.uid() = user_id);

-- a redeemed reward lands in the wallet as its own kind
alter table public.wallet_ledger drop constraint if exists wallet_ledger_kind_check;
alter table public.wallet_ledger add constraint wallet_ledger_kind_check
  check (kind in ('topup', 'spend', 'release', 'refund', 'adjust', 'reward'));

-- ── claim a referral: all checks and both credits in one transaction ────────
-- Returns {"ok":true,...} or {"ok":false,"error":"<code>"}.
create or replace function public.claim_referral(
  p_referrer uuid, p_referee uuid, p_referrer_punya int, p_welcome_punya int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  referee_created timestamptz;
  rid uuid;
begin
  if p_referrer is null or p_referee is null or p_referrer = p_referee then
    return jsonb_build_object('ok', false, 'error', 'self_referral');
  end if;
  if not exists (select 1 from auth.users where id = p_referrer) then
    return jsonb_build_object('ok', false, 'error', 'unknown_referrer');
  end if;
  select created_at into referee_created from auth.users where id = p_referee;
  if referee_created is null then
    return jsonb_build_object('ok', false, 'error', 'unknown_referee');
  end if;
  if referee_created < now() - interval '7 days' then
    return jsonb_build_object('ok', false, 'error', 'not_new');
  end if;
  -- two new accounts cannot refer each other
  if exists (select 1 from public.referrals where referrer_id = p_referee and referee_id = p_referrer) then
    return jsonb_build_object('ok', false, 'error', 'mutual');
  end if;

  insert into public.referrals (referrer_id, referee_id)
  values (p_referrer, p_referee)
  on conflict (referee_id) do nothing
  returning id into rid;
  if rid is null then
    return jsonb_build_object('ok', false, 'error', 'already_referred');
  end if;

  if p_referrer_punya > 0 then
    insert into public.punya_ledger (user_id, amount, reason, ref_id)
    values (p_referrer, p_referrer_punya, 'referral', 'referral:' || rid);
  end if;
  if p_welcome_punya > 0 then
    insert into public.punya_ledger (user_id, amount, reason, ref_id)
    values (p_referee, p_welcome_punya, 'referral_welcome', 'welcome:' || rid);
  end if;

  update public.referrals
     set status = 'rewarded', rewarded_at = now(), punya_awarded = greatest(p_referrer_punya, 0)
   where id = rid;

  return jsonb_build_object('ok', true, 'referral_id', rid, 'welcome', greatest(p_welcome_punya, 0));
end;
$$;

-- ── reveal today's gift: draws once, credits once, same answer every time ───
create or replace function public.reveal_daily_gift(p_user uuid, p_day date, p_amount int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.daily_gifts%rowtype;
  fresh boolean := false;
begin
  insert into public.daily_gifts (user_id, day, amount)
  values (p_user, p_day, p_amount)
  on conflict (user_id, day) do nothing;

  select * into g from public.daily_gifts where user_id = p_user and day = p_day for update;
  if g.revealed_at is null then
    update public.daily_gifts set revealed_at = now() where user_id = p_user and day = p_day;
    insert into public.punya_ledger (user_id, amount, reason, ref_id)
    values (p_user, g.amount, 'daily_gift', 'gift:' || p_user || ':' || p_day)
    on conflict (ref_id) do nothing;
    fresh := true;
  end if;

  return jsonb_build_object('ok', true, 'amount', g.amount, 'fresh', fresh,
                            'balance', public.punya_balance(p_user));
end;
$$;

-- ── redeem a reward: check, deduct and grant in one transaction ─────────────
create or replace function public.redeem_reward(
  p_user uuid, p_reward_id text, p_cost int, p_wallet_rupees int, p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  bal int;
  rid uuid;
begin
  if p_cost is null or p_cost <= 0 or p_wallet_rupees is null or p_wallet_rupees < 0 then
    return jsonb_build_object('ok', false, 'error', 'bad_reward');
  end if;
  perform pg_advisory_xact_lock(hashtext('punya:' || p_user::text));
  bal := public.punya_balance(p_user);
  if bal < p_cost then
    return jsonb_build_object('ok', false, 'error', 'insufficient', 'balance', bal);
  end if;

  insert into public.redemptions (user_id, reward_id, cost, wallet_rupees)
  values (p_user, p_reward_id, p_cost, p_wallet_rupees)
  returning id into rid;

  insert into public.punya_ledger (user_id, amount, reason, ref_id)
  values (p_user, -p_cost, 'redeem', 'redeem:' || rid);

  if p_wallet_rupees > 0 then
    insert into public.wallet_ledger (user_id, amount, kind, ref, note)
    values (p_user, p_wallet_rupees, 'reward', 'punya:' || rid, p_note);
  end if;

  return jsonb_build_object('ok', true, 'redemption_id', rid, 'balance', bal - p_cost);
end;
$$;

-- Only the service role may call these. Supabase grants EXECUTE to everyone by
-- default, which would let any signed-in user mint Punya through /rpc.
revoke execute on function public.punya_balance(uuid)                     from public, anon, authenticated;
revoke execute on function public.claim_referral(uuid, uuid, int, int)    from public, anon, authenticated;
revoke execute on function public.reveal_daily_gift(uuid, date, int)      from public, anon, authenticated;
revoke execute on function public.redeem_reward(uuid, text, int, int, text) from public, anon, authenticated;
grant execute on function public.punya_balance(uuid)                      to service_role;
grant execute on function public.claim_referral(uuid, uuid, int, int)     to service_role;
grant execute on function public.reveal_daily_gift(uuid, date, int)       to service_role;
grant execute on function public.redeem_reward(uuid, text, int, int, text) to service_role;
