-- @file  packages/db/migrations/0038_plan_day_limit.sql
-- @area  Database
-- @what  The Desk's daily loss limit set for one day (owner request, 30 Nov 2026): the amount, where it came from (typed, the sum of the day's stop-losses, or the trader's usual limit) and when it was set; part of the day's plan, so it is in "Export my data" and removed with the account.
--
-- trade_plans already belongs to the trader (0036: API filters by user, the app never deletes, cleared on deletion);
-- export_user_data() returns plans with to_jsonb-free fields, so the limit is added to that entry below.

alter table public.trade_plans add column if not exists daily_loss_limit numeric(20, 6) check (daily_loss_limit is null or daily_loss_limit > 0);
alter table public.trade_plans add column if not exists limit_source text check (limit_source is null or limit_source in ('manual', 'sl_sum', 'usual'));
alter table public.trade_plans add column if not exists limit_set_at timestamptz;

-- ---------------------------------------------------------------- export (0037 + the day's limit)
create or replace function public.export_user_data(p_request uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_user uuid;
begin
  select user_id into v_user from data_requests where id = p_request and kind = 'export' and status = 'processing';
  if not found then raise exception 'not_an_open_export' using errcode = 'P0001'; end if;
  return export_user_data_base(p_request) || jsonb_build_object(
    'journal', coalesce((select jsonb_agg(jsonb_build_object('trade', n.trade_key, 'setup', n.setup, 'tags', n.tags, 'emotion', n.emotion,
                  'note', n.note, 'created_at', n.created_at, 'updated_at', n.updated_at) order by n.created_at)
                from trade_notes n where n.user_id = v_user), '[]'),
    'thirty_day_plans', coalesce((select jsonb_agg(jsonb_build_object('report', p.report_id, 'generated_on', p.generated_on, 'checkup_on', p.checkup_on,
                  'plan', p.plan) order by p.generated_on)
                from plan_snapshots p where p.user_id = v_user), '[]'),
    'checkup_reminders', coalesce((select jsonb_agg(jsonb_build_object('remind_on', r.remind_on, 'created_at', r.created_at, 'sent_at', r.sent_at,
                  'cancelled_at', r.cancelled_at) order by r.created_at)
                from plan_reminders r where r.user_id = v_user), '[]'),
    'report_capital', coalesce((select jsonb_agg(jsonb_build_object('report', r.id, 'capital', r.capital) order by r.created_at)
                from reports r where r.user_id = v_user and r.purged_at is null and r.capital is not null), '[]'),
    'founding_trader', (select u.founding_no from users u where u.id = v_user),
    'desk_settings', (select to_jsonb(s) - 'user_id' from desk_settings s where s.user_id = v_user),
    'trade_check_profile', (select jsonb_build_object(
        'built_at', p.built_at, 'version', p.active_version, 'period_from', p.period_from, 'period_to', p.period_to,
        'baseline', (select to_jsonb(b) - 'user_id' from trader_baselines b where b.user_id = v_user and b.profile_version = p.active_version),
        'patterns', coalesce((select jsonb_agg(jsonb_build_object('segment', t.segment_key, 'trades', t.n_trades, 'days', t.n_days, 'win_rate', t.win_rate,
                      'total_pnl', t.total_pnl, 'verdict', t.verdict) order by t.segment_key)
                    from trader_patterns t where t.user_id = v_user and t.profile_version = p.active_version and t.shown), '[]'))
      from trader_profiles p where p.user_id = v_user),
    'trade_check_rules', coalesce((select jsonb_agg(jsonb_build_object('kind', r.kind, 'params', r.params, 'source', r.source, 'active', r.active,
                  'created_at', r.created_at) order by r.created_at)
                from trader_rules r where r.user_id = v_user), '[]'),
    'trade_plans', coalesce((select jsonb_agg(jsonb_build_object('date', p.plan_date, 'daily_loss_limit', p.daily_loss_limit, 'limit_source', p.limit_source,
                  'lines', coalesce((select jsonb_agg(jsonb_build_object('text', l.raw_text, 'parsed', l.parsed, 'checks', l.check_result, 'decision', l.decision,
                                'keep_reason', l.keep_reason, 'created_at', l.created_at,
                                'outcome', (select jsonb_build_object('taken', o.taken, 'result', o.manual_pnl, 'matched_result', o.matched_pnl)
                                              from plan_outcomes o where o.line_id = l.id)) order by l.position)
                              from trade_plan_lines l where l.plan_id = p.id), '[]'),
                  'checklist', (select c.items from plan_checklist c where c.user_id = v_user and c.plan_date = p.plan_date),
                  'score', (select to_jsonb(s) - 'user_id' - 'plan_date' from plan_day_scores s where s.user_id = v_user and s.plan_date = p.plan_date)) order by p.plan_date)
                from trade_plans p where p.user_id = v_user), '[]'),
    'journal_trades', coalesce((select jsonb_agg(jsonb_build_object('date', j.plan_date, 'text', j.raw_text, 'result', j.pnl, 'created_at', j.created_at) order by j.created_at)
                from journal_trades j where j.user_id = v_user), '[]')
  );
end $$;
revoke all on function public.export_user_data(uuid) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'lens_worker') then grant execute on function public.export_user_data(uuid) to lens_worker; end if;
end $$;
