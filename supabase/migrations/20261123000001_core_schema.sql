-- ════════════════════════════════════════════════════════════════════════════
--  Jay Ville Grove — Villa booking & property management: core schema
--  Target: Supabase PostgreSQL 15+ (also runs on local PGlite for development/tests)
--  Conventions:
--    • UUID primary keys, property_id on every business table (future multi-property / SaaS)
--    • Money stored as integer minor units (bigint) + explicit ISO currency
--    • Stay nights stored as LOCAL property dates; stays are half-open [check_in, check_out)
--    • Row Level Security enabled on every table; server performs admin work as the
--      signed-in user (role "authenticated" + JWT claims) so policies always apply
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists btree_gist;

-- ── Properties & configuration ─────────────────────────────────────────────
create table public.properties (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name        text not null check (length(name) between 1 and 120),
  timezone    text not null default 'Asia/Colombo',
  currency    char(3) not null default 'LKR' check (currency ~ '^[A-Z]{3}$'),
  created_at  timestamptz not null default now()
);

create table public.units (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  name         text not null check (length(name) between 1 and 120),
  is_default   boolean not null default false,
  bedrooms     int check (bedrooms is null or bedrooms between 0 and 100),
  bathrooms    int check (bathrooms is null or bathrooms between 0 and 100),
  max_guests   int check (max_guests is null or max_guests between 1 and 500),
  created_at   timestamptz not null default now(),
  unique (property_id, name)
);
create unique index units_one_default on public.units (property_id) where is_default;

create table public.property_settings (
  property_id               uuid primary key references public.properties(id) on delete cascade,
  check_in_time             time,
  check_out_time            time,
  min_nights                int not null default 1 check (min_nights between 1 and 365),
  max_nights                int not null default 60 check (max_nights between 1 and 730),
  max_guests                int check (max_guests is null or max_guests between 1 and 500),
  turnaround_days           int not null default 0 check (turnaround_days between 0 and 14),
  booking_window_days       int not null default 540 check (booking_window_days between 30 and 1095),
  booking_enabled           boolean not null default true,
  -- Pricing (null = not configured → guests see "Request a quotation")
  base_rate_minor           bigint check (base_rate_minor is null or base_rate_minor > 0),
  weekend_rate_minor        bigint check (weekend_rate_minor is null or weekend_rate_minor > 0),
  weekend_nights            int[] not null default '{5,6}',  -- ISO weekday of the NIGHT (1=Mon … 7=Sun); default Fri+Sat nights
  cleaning_fee_minor        bigint check (cleaning_fee_minor is null or cleaning_fee_minor >= 0),
  extra_guest_threshold     int check (extra_guest_threshold is null or extra_guest_threshold >= 1),
  extra_guest_fee_minor     bigint check (extra_guest_fee_minor is null or extra_guest_fee_minor >= 0),
  service_charge_bp         int not null default 0 check (service_charge_bp between 0 and 10000), -- basis points (1% = 100)
  tax_bp                    int not null default 0 check (tax_bp between 0 and 10000),
  deposit_bp                int check (deposit_bp is null or deposit_bp between 0 and 10000),
  -- Contact & channels
  whatsapp_number           text check (whatsapp_number is null or whatsapp_number ~ '^[0-9]{8,15}$'),
  notification_email        text check (notification_email is null or notification_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  sync_stale_hours          int not null default 12 check (sync_stale_hours between 1 and 168),
  house_rules               text,
  updated_at                timestamptz not null default now()
);

-- ── People & access ────────────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  created_at  timestamptz not null default now()
);

create table public.memberships (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  role         text not null check (role in ('owner', 'manager', 'staff')),
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (property_id, user_id)
);
create index memberships_user on public.memberships (user_id) where active;

-- ── Guests & reservations ──────────────────────────────────────────────────
create table public.guests (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  full_name    text not null check (length(full_name) between 1 and 160),
  email        text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone        text check (phone is null or length(phone) <= 40),
  country      text check (country is null or length(country) <= 80),
  notes        text check (notes is null or length(notes) <= 4000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index guests_email_per_property on public.guests (property_id, lower(email)) where email is not null;
create index guests_name_search on public.guests (property_id, lower(full_name));

create table public.reservations (
  id                  uuid primary key default gen_random_uuid(),
  property_id         uuid not null references public.properties(id) on delete cascade,
  unit_id             uuid not null references public.units(id) on delete restrict,
  reference           text not null unique check (reference ~ '^JVG-[A-Z0-9]{6}$'),
  access_token_hash   text,                     -- lets a guest view their own request page
  guest_id            uuid references public.guests(id) on delete set null,
  -- What the guest typed on the request form. Public forms never overwrite an existing guest profile.
  contact             jsonb check (contact is null or jsonb_typeof(contact) = 'object'),
  source             text not null check (source in ('direct', 'airbnb', 'booking_com', 'manual', 'other')),
  status              text not null check (status in ('pending', 'awaiting_payment', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'rejected')),
  check_in            date not null,
  check_out           date not null,
  stay                daterange generated always as (daterange(check_in, check_out, '[)')) stored,
  adults              int not null default 1 check (adults between 1 and 100),
  children            int not null default 0 check (children between 0 and 100),
  arrival_time        text check (arrival_time is null or length(arrival_time) <= 40),
  special_requests    text check (special_requests is null or length(special_requests) <= 4000),
  message             text check (message is null or length(message) <= 4000),
  internal_notes      text check (internal_notes is null or length(internal_notes) <= 8000),
  currency            char(3) not null default 'LKR' check (currency ~ '^[A-Z]{3}$'),
  quoted_total_minor  bigint check (quoted_total_minor is null or quoted_total_minor >= 0),
  price_breakdown     jsonb,
  total_minor         bigint check (total_minor is null or total_minor >= 0),   -- agreed booking value
  commission_minor    bigint check (commission_minor is null or commission_minor >= 0),
  discount_minor      bigint check (discount_minor is null or discount_minor >= 0),
  request_fingerprint text,
  created_by          uuid references public.profiles(id) on delete set null,
  approved_by         uuid references public.profiles(id) on delete set null,
  approved_at         timestamptz,
  cancelled_at        timestamptz,
  status_reason       text check (status_reason is null or length(status_reason) <= 1000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint reservations_dates check (check_out > check_in),
  -- THE double-booking guarantee: no two date-holding reservations may overlap on the same unit.
  -- Half-open ranges mean a checkout day can be another stay's check-in day.
  constraint reservations_no_overlap exclude using gist (unit_id with =, stay with &&)
    where (status in ('awaiting_payment', 'confirmed', 'checked_in', 'checked_out'))
);
create index reservations_property_dates on public.reservations using gist (property_id, stay);
create index reservations_status on public.reservations (property_id, status, check_in);
create index reservations_guest on public.reservations (guest_id);
create index reservations_fingerprint on public.reservations (request_fingerprint) where request_fingerprint is not null;

create table public.reservation_status_history (
  id              uuid primary key default gen_random_uuid(),
  reservation_id  uuid not null references public.reservations(id) on delete cascade,
  property_id     uuid not null references public.properties(id) on delete cascade,
  from_status     text,
  to_status       text not null,
  changed_by      uuid references public.profiles(id) on delete set null,
  note            text check (note is null or length(note) <= 2000),
  created_at      timestamptz not null default now()
);
create index status_history_reservation on public.reservation_status_history (reservation_id, created_at);

-- Owner-created date blocks (maintenance, personal use, …)
create table public.availability_blocks (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  unit_id      uuid not null references public.units(id) on delete cascade,
  start_date   date not null,
  end_date     date not null,
  span         daterange generated always as (daterange(start_date, end_date, '[)')) stored,
  reason       text check (reason is null or length(reason) <= 500),
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint blocks_dates check (end_date > start_date)
);
create index blocks_unit_span on public.availability_blocks using gist (unit_id, span);

-- ── Pricing rules ──────────────────────────────────────────────────────────
create table public.pricing_rules (
  id                 uuid primary key default gen_random_uuid(),
  property_id        uuid not null references public.properties(id) on delete cascade,
  name               text not null check (length(name) between 1 and 120),
  kind               text not null check (kind in ('rate', 'length_discount')),
  start_date         date,
  end_date           date,           -- exclusive
  nightly_rate_minor bigint check (nightly_rate_minor is null or nightly_rate_minor > 0),
  weekend_rate_minor bigint check (weekend_rate_minor is null or weekend_rate_minor > 0),
  min_nights         int check (min_nights is null or min_nights between 1 and 365),
  discount_bp        int check (discount_bp is null or discount_bp between 1 and 9000),
  priority           int not null default 0,
  active             boolean not null default true,
  created_at         timestamptz not null default now(),
  constraint pricing_rate_shape check (
    (kind = 'rate' and start_date is not null and end_date is not null and end_date > start_date and nightly_rate_minor is not null)
    or (kind = 'length_discount' and discount_bp is not null and min_nights is not null)
  )
);
create index pricing_rules_property on public.pricing_rules (property_id, active);

-- ── Channel (OTA calendar) integrations ───────────────────────────────────
create table public.channel_connections (
  id               uuid primary key default gen_random_uuid(),
  property_id      uuid not null references public.properties(id) on delete cascade,
  unit_id          uuid not null references public.units(id) on delete cascade,
  channel          text not null check (channel in ('airbnb', 'booking_com', 'other')),
  label            text not null check (length(label) between 1 and 80),
  ical_url         text check (ical_url is null or length(ical_url) <= 2048),  -- PRIVATE: owner-only (RLS)
  status           text not null default 'not_connected' check (status in ('not_connected', 'active', 'error', 'disabled')),
  last_attempt_at  timestamptz,
  last_success_at  timestamptz,
  last_error       text check (last_error is null or length(last_error) <= 1000),
  event_count      int not null default 0,
  empty_streak     int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (property_id, channel, label)
);

create table public.imported_events (
  id             uuid primary key default gen_random_uuid(),
  connection_id  uuid not null references public.channel_connections(id) on delete cascade,
  property_id    uuid not null references public.properties(id) on delete cascade,
  unit_id        uuid not null references public.units(id) on delete cascade,
  external_uid   text not null check (length(external_uid) <= 512),
  start_date     date not null,
  end_date       date not null,
  span           daterange generated always as (daterange(start_date, end_date, '[)')) stored,
  summary        text check (summary is null or length(summary) <= 200),
  status         text not null default 'active' check (status in ('active', 'cancelled')),
  content_hash   text not null,
  first_seen_at  timestamptz not null default now(),
  last_seen_at   timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint imported_dates check (end_date > start_date),
  unique (connection_id, external_uid)
);
create index imported_unit_span on public.imported_events using gist (unit_id, span) where status = 'active';

create table public.sync_runs (
  id              uuid primary key default gen_random_uuid(),
  connection_id   uuid not null references public.channel_connections(id) on delete cascade,
  property_id     uuid not null references public.properties(id) on delete cascade,
  trigger         text not null check (trigger in ('manual', 'scheduled', 'validation')),
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  status          text not null default 'running' check (status in ('running', 'success', 'warning', 'failed')),
  http_status     int,
  events_seen     int not null default 0,
  created_count   int not null default 0,
  updated_count   int not null default 0,
  cancelled_count int not null default 0,
  message         text check (message is null or length(message) <= 1000)
);
create index sync_runs_connection on public.sync_runs (connection_id, started_at desc);

-- Export feeds (our calendar → Airbnb / Booking.com). Only a SHA-256 hash of the token is stored.
create table public.export_feeds (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  unit_id      uuid not null references public.units(id) on delete cascade,
  label        text not null check (length(label) between 1 and 80),
  token_hash   text not null unique,
  token_hint   text not null,        -- last 4 characters, to help the owner recognise a feed
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  revoked_at   timestamptz,
  last_fetched_at timestamptz
);

-- ── Money ──────────────────────────────────────────────────────────────────
create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  property_id     uuid not null references public.properties(id) on delete cascade,
  reservation_id  uuid not null references public.reservations(id) on delete restrict,
  kind            text not null default 'payment' check (kind in ('payment', 'refund')),
  amount_minor    bigint not null check (amount_minor > 0),
  currency        char(3) not null check (currency ~ '^[A-Z]{3}$'),
  method          text not null check (method in ('bank_transfer', 'cash', 'card_terminal', 'online', 'other')),
  received_on     date not null,
  reference       text check (reference is null or length(reference) <= 120),
  notes           text check (notes is null or length(notes) <= 1000),
  recorded_by     uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index payments_reservation on public.payments (reservation_id);
create index payments_property_date on public.payments (property_id, received_on);
create view public.refunds with (security_invoker = true) as
  select * from public.payments where kind = 'refund';

create table public.expenses (
  id              uuid primary key default gen_random_uuid(),
  property_id     uuid not null references public.properties(id) on delete cascade,
  category        text not null check (category in ('cleaning', 'utilities', 'pool', 'repairs', 'supplies', 'staff', 'marketing', 'ota_commission', 'other')),
  amount_minor    bigint not null check (amount_minor > 0),
  currency        char(3) not null check (currency ~ '^[A-Z]{3}$'),
  incurred_on     date not null,
  description     text not null check (length(description) between 1 and 500),
  vendor          text check (vendor is null or length(vendor) <= 160),
  attachment_url  text check (attachment_url is null or attachment_url ~* '^https://'),
  reservation_id  uuid references public.reservations(id) on delete set null,
  recorded_by     uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index expenses_property_date on public.expenses (property_id, incurred_on);

-- ── Operations ─────────────────────────────────────────────────────────────
create table public.housekeeping_tasks (
  id              uuid primary key default gen_random_uuid(),
  property_id     uuid not null references public.properties(id) on delete cascade,
  reservation_id  uuid references public.reservations(id) on delete cascade,
  kind            text not null check (kind in ('turnover', 'pre_arrival', 'deep_clean', 'other')),
  title           text not null check (length(title) between 1 and 160),
  due_date        date not null,
  priority        text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  status          text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  assigned_to     uuid references public.profiles(id) on delete set null,
  checklist       jsonb not null default '[]'::jsonb check (jsonb_typeof(checklist) = 'array'),
  notes           text check (notes is null or length(notes) <= 2000),
  completed_at    timestamptz,
  completed_by    uuid references public.profiles(id) on delete set null,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
-- Automation idempotency: one auto turnover / pre-arrival task per reservation
create unique index housekeeping_auto_once on public.housekeeping_tasks (reservation_id, kind)
  where reservation_id is not null and kind in ('turnover', 'pre_arrival');
create index housekeeping_due on public.housekeeping_tasks (property_id, status, due_date);
create index housekeeping_assignee on public.housekeeping_tasks (assigned_to) where status in ('open', 'in_progress');

create table public.maintenance_requests (
  id                    uuid primary key default gen_random_uuid(),
  property_id           uuid not null references public.properties(id) on delete cascade,
  title                 text not null check (length(title) between 1 and 160),
  description           text check (description is null or length(description) <= 4000),
  reported_on           date not null,
  due_date              date,
  priority              text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status                text not null default 'open' check (status in ('open', 'in_progress', 'done', 'cancelled')),
  assigned_to           uuid references public.profiles(id) on delete set null,
  estimated_cost_minor  bigint check (estimated_cost_minor is null or estimated_cost_minor >= 0),
  actual_cost_minor     bigint check (actual_cost_minor is null or actual_cost_minor >= 0),
  currency              char(3) not null default 'LKR',
  completion_notes      text check (completion_notes is null or length(completion_notes) <= 2000),
  completed_at          timestamptz,
  created_by            uuid references public.profiles(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index maintenance_status on public.maintenance_requests (property_id, status, due_date);

create table public.inventory_items (
  id             uuid primary key default gen_random_uuid(),
  property_id    uuid not null references public.properties(id) on delete cascade,
  name           text not null check (length(name) between 1 and 120),
  category       text not null check (category in ('toiletries', 'cleaning', 'linen', 'towels', 'kitchen', 'pool', 'other')),
  unit_label     text not null default 'units' check (length(unit_label) <= 20),
  quantity       numeric(12, 2) not null default 0 check (quantity >= 0),
  reorder_level  numeric(12, 2) not null default 0 check (reorder_level >= 0),
  notes          text check (notes is null or length(notes) <= 1000),
  updated_at     timestamptz not null default now()
);
create unique index inventory_name_per_property on public.inventory_items (property_id, lower(name));

-- ── Communication, notifications, audit ───────────────────────────────────
create table public.message_templates (
  id           uuid primary key default gen_random_uuid(),
  property_id  uuid not null references public.properties(id) on delete cascade,
  key          text not null check (key in ('inquiry_ack', 'request_received', 'booking_approved', 'payment_instructions', 'pre_arrival', 'welcome', 'checkout_reminder', 'review_request', 'booking_declined')),
  name         text not null,
  subject      text not null check (length(subject) <= 200),
  body         text not null check (length(body) <= 8000),
  updated_at   timestamptz not null default now(),
  unique (property_id, key)
);

create table public.notifications (
  id              uuid primary key default gen_random_uuid(),
  property_id     uuid not null references public.properties(id) on delete cascade,
  audience        text not null check (audience in ('owner', 'guest')),
  kind            text not null check (length(kind) <= 60),
  channel         text not null default 'email' check (channel in ('email', 'dashboard')),
  recipient       text,
  subject         text not null check (length(subject) <= 200),
  body            text not null check (length(body) <= 10000),
  status          text not null check (status in ('draft', 'pending', 'sent', 'failed', 'skipped')),
  reservation_id  uuid references public.reservations(id) on delete set null,
  dedupe_key      text unique,
  error           text check (error is null or length(error) <= 1000),
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  sent_at         timestamptz
);
create index notifications_property on public.notifications (property_id, created_at desc);

create table public.audit_logs (
  id           bigint generated always as identity primary key,
  property_id  uuid references public.properties(id) on delete cascade,
  actor_id     uuid references public.profiles(id) on delete set null,
  actor_label  text not null,           -- 'user', 'guest-website', 'system:sync', …
  action       text not null check (length(action) <= 80),
  entity       text not null check (length(entity) <= 60),
  entity_id    text,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_property_time on public.audit_logs (property_id, created_at desc);

-- Fixed-window rate limiting for public forms (keys are salted hashes, never raw IPs)
create table public.rate_limits (
  key           text not null,
  window_start  timestamptz not null,
  hits          int not null default 1,
  primary key (key, window_start)
);

-- ════════════════════════════════════════════════════════════════════════════
--  Authorization helpers & Row Level Security
-- ════════════════════════════════════════════════════════════════════════════

-- True when the signed-in user has one of the given roles on the property.
-- SECURITY DEFINER so policies can consult memberships without recursive RLS.
create or replace function public.has_property_role(p_property uuid, p_roles text[])
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.property_id = p_property and m.user_id = auth.uid() and m.active and m.role = any (p_roles)
  );
$$;
revoke all on function public.has_property_role(uuid, text[]) from public;
grant execute on function public.has_property_role(uuid, text[]) to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'properties','units','property_settings','profiles','memberships','guests','reservations',
    'reservation_status_history','availability_blocks','pricing_rules','channel_connections',
    'imported_events','sync_runs','export_feeds','payments','expenses','housekeeping_tasks',
    'maintenance_requests','inventory_items','message_templates','notifications','audit_logs','rate_limits'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- Everyone who works at the property can see the property, its units and settings
create policy properties_member_read on public.properties for select to authenticated
  using (public.has_property_role(id, array['owner','manager','staff']));
create policy units_member_read on public.units for select to authenticated
  using (public.has_property_role(property_id, array['owner','manager','staff']));
create policy units_owner_write on public.units for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));
create policy settings_member_read on public.property_settings for select to authenticated
  using (public.has_property_role(property_id, array['owner','manager','staff']));
create policy settings_owner_write on public.property_settings for update to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));

-- Profiles: yourself, plus colleagues on a shared property
create policy profiles_self on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.memberships a join public.memberships b on a.property_id = b.property_id
    where a.user_id = auth.uid() and a.active and b.user_id = profiles.id));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy memberships_read on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.has_property_role(property_id, array['owner','manager']));
create policy memberships_owner_write on public.memberships for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));

-- Guest & booking data: owner + manager (staff never see guest personal data)
create policy guests_ops on public.guests for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy reservations_ops on public.reservations for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy history_ops on public.reservation_status_history for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy blocks_ops on public.availability_blocks for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy imported_ops_read on public.imported_events for select to authenticated
  using (public.has_property_role(property_id, array['owner','manager']));
create policy imported_owner_write on public.imported_events for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));
create policy sync_runs_read on public.sync_runs for select to authenticated
  using (public.has_property_role(property_id, array['owner','manager']));
create policy sync_runs_owner_write on public.sync_runs for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));

-- Private calendar URLs & export tokens: owner only
create policy channels_owner on public.channel_connections for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));
create policy export_owner on public.export_feeds for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));

-- Pricing: managers can read, owner changes rates
create policy pricing_read on public.pricing_rules for select to authenticated
  using (public.has_property_role(property_id, array['owner','manager']));
create policy pricing_owner_write on public.pricing_rules for all to authenticated
  using (public.has_property_role(property_id, array['owner'])) with check (public.has_property_role(property_id, array['owner']));

-- Financial data: owner + manager only
create policy payments_ops on public.payments for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy expenses_ops on public.expenses for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));

-- Operations: managers everything; staff only tasks assigned to them
create policy housekeeping_ops on public.housekeeping_tasks for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy housekeeping_staff_read on public.housekeeping_tasks for select to authenticated
  using (assigned_to = auth.uid() and public.has_property_role(property_id, array['staff']));
create policy housekeeping_staff_update on public.housekeeping_tasks for update to authenticated
  using (assigned_to = auth.uid() and public.has_property_role(property_id, array['staff']))
  with check (assigned_to = auth.uid() and public.has_property_role(property_id, array['staff']));
create policy maintenance_ops on public.maintenance_requests for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy maintenance_staff_read on public.maintenance_requests for select to authenticated
  using (assigned_to = auth.uid() and public.has_property_role(property_id, array['staff']));
create policy maintenance_staff_update on public.maintenance_requests for update to authenticated
  using (assigned_to = auth.uid() and public.has_property_role(property_id, array['staff']))
  with check (assigned_to = auth.uid() and public.has_property_role(property_id, array['staff']));
create policy inventory_read on public.inventory_items for select to authenticated
  using (public.has_property_role(property_id, array['owner','manager','staff']));
create policy inventory_write on public.inventory_items for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));

create policy templates_ops on public.message_templates for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));
create policy notifications_ops on public.notifications for all to authenticated
  using (public.has_property_role(property_id, array['owner','manager'])) with check (public.has_property_role(property_id, array['owner','manager']));

-- Audit log: owner reads; members append their own entries
create policy audit_owner_read on public.audit_logs for select to authenticated
  using (public.has_property_role(property_id, array['owner']));
create policy audit_member_insert on public.audit_logs for insert to authenticated
  with check (actor_id = auth.uid() and public.has_property_role(property_id, array['owner','manager','staff']));

-- rate_limits: no policies → only the server's privileged connection can use it.

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
