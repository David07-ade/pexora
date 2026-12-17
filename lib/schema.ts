// Amounts are shannons (1 CKB = 100,000,000). audit_events is append-only: the trigger refuses edits.
export const SCHEMA = `
create table if not exists workspaces (id text primary key, key_hash text not null unique, created_at timestamptz not null default now());
create table if not exists agents (id text primary key, workspace_id text not null references workspaces, name text not null, key_hash text not null unique, active boolean not null default true);
create table if not exists policies (agent_id text primary key references agents, max_payment bigint not null check (max_payment > 0), approval_above bigint not null, approved_providers text[] not null, expires_at timestamptz not null);
create table if not exists providers (id text primary key, workspace_id text not null references workspaces, name text not null, public_key text not null, sample_key text);
create table if not exists tasks (id text primary key, agent_id text not null references agents, title text not null, budget bigint not null check (budget >= 0), reserved bigint not null default 0 check (reserved >= 0), spent bigint not null default 0, created_at timestamptz not null default now(), check (reserved + spent <= budget));
create table if not exists payments (id text primary key, task_id text not null references tasks, agent_id text not null references agents, provider_id text not null, amount bigint not null, max_fee bigint not null, invoice text not null, idempotency_key text not null, decision text not null check (decision in ('approved','needs_approval','rejected')), reason text not null, status text not null check (status in ('waiting','blocked','queued','sending','inflight','success','failed')), payment_hash text, fee bigint, failure text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (agent_id, idempotency_key));
create unique index if not exists one_live_payment_per_invoice on payments (invoice) where status not in ('blocked','failed');
create unique index if not exists one_live_payment_per_hash on payments (payment_hash) where status <> 'failed';
create table if not exists service_receipts (id text primary key, payment_id text not null unique references payments, body jsonb not null, signature text not null, received_at timestamptz not null default now());
create table if not exists orders (id text primary key, agent_id text not null references agents, provider_id text not null references providers, item text not null, amount bigint not null, invoice text unique, created_at timestamptz not null default now());
alter table agents add column if not exists created_at timestamptz not null default now();
alter table agents add column if not exists role text not null default '';
create table if not exists starter_wallets (id text primary key, body text, workspace_id text, made_at timestamptz not null default now(), taken_at timestamptz);
create table if not exists wallet_troubles (id bigserial primary key, workspace_id text not null, detail jsonb not null, at timestamptz not null default now());
create index if not exists starter_by_workspace on starter_wallets (workspace_id);
create table if not exists audit_events (seq bigserial primary key, task_id text, payment_id text, kind text not null, detail jsonb not null, at timestamptz not null default now());
create or replace function audit_is_append_only() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'audit_events is append-only'; end $$;
drop trigger if exists audit_guard on audit_events;
create trigger audit_guard before update or delete on audit_events for each row execute function audit_is_append_only();
`;
export type Q = { query: (sql: string, params?: any[]) => Promise<{ rows: any[] }> };
export type Db = Q & { transaction: <T>(fn: (tx: Q) => Promise<T>) => Promise<T> };
