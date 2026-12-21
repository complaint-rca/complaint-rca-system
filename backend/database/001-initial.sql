create table users(email text primary key, name text not null, role text not null check(role in ('AGENT','OWNER','ADMIN')), password_hash text not null);
create table session(sid varchar primary key, sess json not null, expire timestamp not null);
create index session_expire on session(expire);
create table groups(
 id text primary key, name text unique not null, criteria text not null, owner text not null references users,
 state text not null default 'INVESTIGATING', version int not null default 1
);
create sequence complaint_number;
create table complaints(
 id text primary key, received_at timestamptz not null, channel text not null, description text not null,
 symptom text not null, ordered int, invoice int, delivery_note int, received int,
 status text not null, group_id text references groups, missing text, resolution text,
 version int not null default 1,
 check(ordered>=0 and invoice>=0 and delivery_note>=0 and received>=0),
 check((status in ('GROUPED','CLOSED')) = (group_id is not null)),
 check(status <> 'NEEDS_INFO' or missing is not null)
);
create index by_group on complaints(group_id,received_at);
create index by_status on complaints(status,received_at);
create table hypotheses(
 id serial primary key, group_id text not null references groups, statement text not null, author text not null, created_at timestamptz default now()
);
create table evidence(
 id serial primary key, hypothesis_id int not null references hypotheses, complaint_id text not null references complaints,
 ref text not null, observation text not null, stance text not null check(stance in ('FOR','AGAINST')),
 author text not null, created_at timestamptz default now()
);
create table revisions(
 id serial primary key, group_id text not null references groups, revision int not null, hypothesis_id int not null references hypotheses,
 cause text not null, stage text not null, rationale text not null, citations jsonb not null, author text not null, created_at timestamptz default now(),
 unique(group_id,revision), check(jsonb_array_length(citations)>0)
);
create table actions(
 id serial primary key, revision_id int not null references revisions, measure text not null, owner text not null references users,
 due date not null, status text not null default 'PLANNED', implemented_at timestamptz, outcome text, reviewed_at timestamptz, version int not null default 1
);
create table logs(
 id serial primary key, kind text not null, at timestamptz not null default now(), actor text not null, entity text not null,
 record text not null, reason text not null, request_id text not null, old_data jsonb, new_data jsonb
);
create index audit_record on logs(record,at desc);
create index audit_type on logs(kind,at desc);
create function record_change() returns trigger language plpgsql as $$
begin
 insert into logs(kind,actor,entity,record,reason,request_id,old_data,new_data) values(
 'AUDIT',current_setting('rca.actor'),tg_table_name,new.id::text,current_setting('rca.reason'),current_setting('rca.request'),to_jsonb(old),to_jsonb(new));
 return new;
end $$;
do $$
declare t text;
begin
 foreach t in array array['complaints','groups','hypotheses','evidence','revisions','actions'] loop
 execute format('create trigger audit after insert or update on %I for each row execute function record_change()',t);
 end loop;
end $$;
