create table if not exists erp_snapshot (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
