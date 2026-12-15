-- 027_website_form_key.sql
-- Leads from the website's own pages go into the CRM too (owner 12/15/26: "how can we get if they fill it
-- out through the website ... it still gets inputted into the CRM as a new lead with a notification").
-- Needs 026_web_leads.sql (run 11/4). If 026 is ever run again, run this file again after it.
--
-- How it flows:
--   a website page (stormsafe365.github.io, e.g. the Contact page) -> after its Formspree email, the
--   visitor's browser posts to the design server, POST /api/lead?kind=site&k=<site key>
--   (design page project, server/lead.js) -> submit_site_lead() below.
--
-- What is new:
--   * a SECOND key, only for the website pages. It sits in the pages themselves (anyone can read it), so it
--     is NOT the Wix key: the Wix key stays private in the Wix automations, and the site key can be
--     changed or switched off on its own (update web_lead_settings set site_key_hash = null where id = 1).
--   * submit_site_lead(): takes ONLY the site key, and at most 50 website-page leads a day. That cap is
--     its own: website-page leads never use up the Wix leads' 300 a day (and Wix leads never use up these).
--   * the lead is made / matched exactly as a Wix lead (same phone / email match, same "call back today"
--     follow-up, same rep), with source detail "Website form" and the page's name at the top of the note:
--     "New lead from the website (Contact page)."
--   * submit_web_lead() (the Wix chat + Start Your Project form) is unchanged, except that its 300 a day
--     now counts only Wix leads. Both functions share one body, web_lead_take() (not callable by the app).
--
-- Run once in the Supabase SQL editor. Safe to re-run.

-- ── The site key's fingerprint (the key itself is in Desktop\StormSafe\KEYS\website-form-key.txt) ──
alter table web_lead_settings add column if not exists site_key_hash text;
alter table web_lead_settings drop constraint if exists web_lead_settings_site_key_hash_check;
alter table web_lead_settings add constraint web_lead_settings_site_key_hash_check
  check (site_key_hash is null or site_key_hash ~ '^[0-9a-f]{64}$');
do $$
begin
  update web_lead_settings set site_key_hash = '34cf4959d6edf8e403cd8c66bda502280d7a1d007d723218f9e9b6ceb99b9797', updated_at = now() where id = 1;
  if not found then
    raise exception 'Run 026_web_leads.sql first (the website leads settings are not there yet).';
  end if;
end;
$$;

-- ── The log: a third kind, and which page it came from ────────────────
alter table web_leads drop constraint if exists web_leads_kind_check;
alter table web_leads add constraint web_leads_kind_check check (kind in ('chat', 'form', 'site'));
alter table web_leads add column if not exists page text;
create index if not exists web_leads_kind_created on web_leads (kind, created_at desc);

-- ── One website lead, whichever door it came in by (the old submit_web_lead body) ──
-- p_kind: 'chat' | 'form' | 'site'; p_page: the website page's name (site only).
create or replace function web_lead_take(
  p_kind    text,
  p_page    text,
  p_name    text,
  p_email   text,
  p_phone   text,
  p_zip     text,
  p_message text,
  p_rep     uuid
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_kind    text := p_kind;
  v_page    text;
  v_name    text;
  v_email   text := lower(btrim(coalesce(p_email, '')));
  v_digits  text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_phone   text := '';
  v_zip     text := btrim(coalesce(p_zip, ''));
  v_msg     text;
  v_where   text;
  v_now     text := to_char(now() at time zone 'America/New_York', 'Mon FMDD, FMHH12:MI AM');
  v_today   date := (now() at time zone 'America/New_York')::date;
  v_client  uuid;
  v_rep     uuid;
  v_result  text;
  v_log     uuid;
  v_act     uuid;
  v_body    text;
begin
  -- Clean what came in.
  v_name := left(btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>"`]', ' ', 'g'), '\s+', ' ', 'g')), 120);
  v_page := case when v_kind = 'site'
                 then left(btrim(regexp_replace(regexp_replace(coalesce(p_page, ''), '[[:cntrl:]<>"`()]', ' ', 'g'), '\s+', ' ', 'g')), 80)
                 else '' end;
  if length(v_email) > 160 or v_email !~ '^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' then
    v_email := '';
  end if;
  if length(v_digits) = 11 and left(v_digits, 1) = '1' then
    v_digits := substr(v_digits, 2);
  end if;
  if length(v_digits) = 10 then
    v_phone := '(' || substr(v_digits, 1, 3) || ') ' || substr(v_digits, 4, 3) || '-' || substr(v_digits, 7, 4);
  else
    v_digits := '';
  end if;
  if v_zip !~ '^[0-9]{5}$' then
    v_zip := '';
  end if;
  v_msg := left(btrim(regexp_replace(regexp_replace(coalesce(p_message, ''), '[<>]', ' ', 'g'),
                                     '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]', ' ', 'g')), 2000);
  if v_name = '' then
    v_name := coalesce(nullif(split_part(v_email, '@', 1), ''), 'Website visitor');
  end if;
  v_where := case v_kind
               when 'chat' then 'the website chat'
               when 'form' then 'the website form'
               else case when v_page <> '' then 'the website (' || v_page || ')' else 'a website form' end
             end;

  -- Nobody to call back (an anonymous chat): count it, make nothing.
  if v_email = '' and v_digits = '' then
    insert into web_leads (kind, name, message, page, result)
    values (v_kind, v_name, nullif(v_msg, ''), nullif(v_page, ''), 'no_contact');
    return 'no_contact';
  end if;

  -- Already a lead? Same matching as the app's "already a lead" check: digits-only phone (a leading 1
  -- dropped) or lower-case email. Leads in Trash do not count.
  select c.id, c.primary_rep into v_client, v_rep
    from clients c
   where c.deleted_at is null
     and ((v_digits <> '' and regexp_replace(regexp_replace(coalesce(c.phone, ''), '\D', '', 'g'), '^1(\d{10})$', '\1') = v_digits)
       or (v_email <> '' and lower(btrim(coalesce(c.email, ''))) = v_email))
   order by c.updated_at desc nulls last
   limit 1;

  if v_client is null then
    insert into clients (name, email, phone, zip, source, source_detail, status, primary_rep, first_contact_date)
    values (v_name, nullif(v_email, ''), nullif(v_phone, ''), nullif(v_zip, ''), 'website_submission',
            case v_kind when 'chat' then 'Wix chat' when 'form' then 'Wix form' else 'Website form' end,
            'new_lead', p_rep, v_today)
    returning id into v_client;
    v_rep := p_rep;
    v_result := 'new';
  else
    -- fill in only what the lead is missing; nothing typed by a rep is changed
    update clients set
      email = coalesce(nullif(btrim(coalesce(email, '')), ''), nullif(v_email, '')),
      phone = coalesce(nullif(btrim(coalesce(phone, '')), ''), nullif(v_phone, '')),
      zip   = coalesce(nullif(btrim(coalesce(zip, '')), ''), nullif(v_zip, ''))
     where id = v_client
       and ((coalesce(btrim(email), '') = '' and v_email <> '')
         or (coalesce(btrim(phone), '') = '' and v_phone <> '')
         or (coalesce(btrim(zip), '') = '' and v_zip <> ''));
    v_result := 'matched';
  end if;

  insert into web_leads (kind, name, email, phone, zip, message, page, client_id, result)
  values (v_kind, v_name, nullif(v_email, ''), nullif(v_phone, ''), nullif(v_zip, ''), nullif(v_msg, ''),
          nullif(v_page, ''), v_client, v_result)
  returning id into v_log;

  -- The lead's timeline: messages from the same place within 3 hours go in one note.
  select a.id into v_act
    from activities a
   where a.client_id = v_client
     and a.type = 'note'
     and a.metadata ->> 'kind' = 'web_lead'
     and a.metadata ->> 'source' = v_kind
     and a.created_at > now() - interval '3 hours'
   order by a.created_at desc
   limit 1;
  if v_act is not null then
    update activities
       set body = left(body || E'\n' || v_now
                       || case when v_page <> '' then ' (' || v_page || ')' else '' end
                       || ': ' || coalesce(nullif(v_msg, ''), '(no message)'), 6000)
     where id = v_act;
  else
    v_body := case v_result
                when 'new' then 'New lead from ' || v_where || '.'
                else 'Came in again through ' || v_where || '.'
              end
              || case when v_email <> '' then E'\nEmail: ' || v_email else '' end
              || case when v_phone <> '' then E'\nPhone: ' || v_phone else '' end
              || case when v_zip <> '' then E'\nZIP: ' || v_zip else '' end
              || E'\n' || v_now || ': ' || coalesce(nullif(v_msg, ''), '(no message)');
    insert into activities (client_id, type, body, metadata, created_by)
    values (v_client, 'note', left(v_body, 6000),
            jsonb_build_object('kind', 'web_lead', 'source', v_kind, 'web_lead_id', v_log), null);
  end if;

  -- A call-back for today, unless one from the website is still open on this lead.
  if not exists (select 1 from follow_ups f
                  where f.client_id = v_client and f.status = 'pending' and f.purpose = 'Website lead: call back') then
    insert into follow_ups (client_id, audience, type, purpose, details, assigned_to, due_date, status, created_by)
    values (v_client, 'client', 'call', 'Website lead: call back',
            left('Came in through ' || v_where || case when v_msg <> '' then ': ' || v_msg else '.' end, 1000),
            coalesce(v_rep, p_rep), v_today, 'pending', null);
  end if;

  return v_result;
end;
$$;

revoke all on function web_lead_take(text, text, text, text, text, text, text, uuid) from public, anon, authenticated;

-- ── The Wix chat + Start Your Project form (same call, same answers as 11/4) ──
-- Returns 'new' | 'matched' | 'no_contact'. Errors (raised as text, read by the server):
--   bad_key (not the Wix key), bad_kind, busy (300 Wix leads today)
create or replace function submit_web_lead(
  p_key     text,
  p_kind    text,
  p_name    text,
  p_email   text,
  p_phone   text,
  p_zip     text,
  p_message text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s      web_lead_settings%rowtype;
  n      int;
  v_kind text := lower(btrim(coalesce(p_kind, '')));
begin
  select * into s from web_lead_settings where id = 1;
  if not found or p_key is null or length(p_key) > 200
     or encode(sha256(convert_to(p_key, 'UTF8')), 'hex') <> s.key_hash then
    raise exception 'bad_key';
  end if;
  if v_kind not in ('chat', 'form') then
    raise exception 'bad_kind';
  end if;

  -- One website lead at a time (Wix and website pages alike), so the cap cannot be raced and one person
  -- sending twice at once is still one lead.
  perform pg_advisory_xact_lock(hashtext('stormsafe.submit_web_lead'));
  select count(*) into n from web_leads where kind in ('chat', 'form') and created_at > now() - interval '1 day';
  if n >= 300 then
    raise exception 'busy';
  end if;

  return web_lead_take(v_kind, null, p_name, p_email, p_phone, p_zip, p_message, s.rep_id);
end;
$$;

revoke all on function submit_web_lead(text, text, text, text, text, text, text) from public;
grant execute on function submit_web_lead(text, text, text, text, text, text, text) to anon, authenticated;

-- ── The website's own pages (their own key, their own 50 a day) ────────
-- Returns 'new' | 'matched' | 'no_contact'. Errors: bad_key (not the site key, or the site key is off),
--   busy (50 website-page leads today)
create or replace function submit_site_lead(
  p_key     text,
  p_page    text,
  p_name    text,
  p_email   text,
  p_phone   text,
  p_zip     text,
  p_message text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s web_lead_settings%rowtype;
  n int;
begin
  select * into s from web_lead_settings where id = 1;
  if not found or s.site_key_hash is null or p_key is null or length(p_key) > 200
     or encode(sha256(convert_to(p_key, 'UTF8')), 'hex') <> s.site_key_hash then
    raise exception 'bad_key';
  end if;

  perform pg_advisory_xact_lock(hashtext('stormsafe.submit_web_lead'));
  select count(*) into n from web_leads where kind = 'site' and created_at > now() - interval '1 day';
  if n >= 50 then
    raise exception 'busy';
  end if;

  return web_lead_take('site', p_page, p_name, p_email, p_phone, p_zip, p_message, s.rep_id);
end;
$$;

revoke all on function submit_site_lead(text, text, text, text, text, text, text) from public;
grant execute on function submit_site_lead(text, text, text, text, text, text, text) to anon, authenticated;

-- the database's web address picks up the new function now, not in a few minutes
notify pgrst, 'reload schema';

-- What the SQL editor shows after the run:
select coalesce(nullif(u.display_name, ''), u.email) as "New website leads go to",
       case when s.site_key_hash is not null then 'on' else 'OFF' end as "Website form key"
  from web_lead_settings s join users u on u.id = s.rep_id;
