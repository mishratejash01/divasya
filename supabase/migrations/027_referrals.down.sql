-- Undo for 027_referrals.sql. Removes only what 027 added.
-- Roll the code back first (the app must stop calling /api/referral/*), then this.
-- Wallet credits already granted from Punya stay in the wallet (they are real
-- money the person holds); their kind is folded back into 'adjust'.

drop function if exists public.redeem_reward(uuid, text, int, int, text);
drop function if exists public.reveal_daily_gift(uuid, date, int);
drop function if exists public.claim_referral(uuid, uuid, int, int);
drop function if exists public.punya_balance(uuid);

update public.wallet_ledger set kind = 'adjust' where kind = 'reward';
alter table public.wallet_ledger drop constraint if exists wallet_ledger_kind_check;
alter table public.wallet_ledger add constraint wallet_ledger_kind_check
  check (kind in ('topup', 'spend', 'release', 'refund', 'adjust'));

drop table if exists public.redemptions;
drop table if exists public.daily_gifts;
drop trigger if exists punya_non_negative on public.punya_ledger;
drop table if exists public.punya_ledger;
drop function if exists public.punya_guard_non_negative();
drop table if exists public.referrals;
