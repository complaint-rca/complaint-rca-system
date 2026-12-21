import { readFileSync } from 'node:fs';
import { hash } from '@node-rs/argon2';
import type { EntityManager } from 'typeorm';
import { z } from 'zod';
import { requiredRow, setAuditContext } from './transaction';

const quantity = z.number().int().nonnegative().nullable();
const complaintFixtures = z
  .array(
    z.object({
      code: z.string().regex(/^C-\d+$/),
      daysAgo: z.number().int().nonnegative(),
      time: z.string().regex(/^\d{2}:\d{2}$/),
      channel: z.string(),
      description: z.string(),
      symptom: z.string(),
      ordered: quantity,
      invoice: quantity,
      deliveryNote: quantity,
      received: quantity,
      status: z.string(),
      group: z.string().nullable(),
      missingInfo: z.string().nullable(),
    }),
  )
  .nonempty();

const evidenceFixtures = z.array(
  z.object({
    phase: z.string(),
    complaint: z.string(),
    reference: z.string(),
    observation: z.string(),
  }),
);

const demoGroups = [
  [
    'A',
    'รับน้อยกว่าเอกสาร',
    'ยอดรับจริงต่ำกว่าใบส่งของหรือใบแจ้งหนี้ ตรวจการหยิบ โหลด และรับของ',
  ],
  [
    'B',
    'ส่งน้อยกว่ายอดสั่ง',
    'จำนวนสั่งเกินใบส่งของ แต่ยอดรับตรงใบส่งของ ตรวจการจัดสรรและแบ่งส่ง',
  ],
  ['C', 'สินค้าเสียหาย', 'สินค้าแตก เปียก หรือชำรุดเมื่อส่งถึงร้าน'],
  ['D', 'ส่งล่าช้า', 'ได้รับสินค้าหลังเวลานัดหมาย'],
  [
    'E',
    'การให้บริการ',
    'เรื่องการบริการที่ไม่เกี่ยวกับจำนวนหรือสภาพสินค้า เช่น พนักงาน เวลารอ หรือการรับเรื่อง',
  ],
];

const owner = 'owner@demo.local';
const dayMs = 86400000;
const investigationFixtures = z.object({
  hypotheses: z.array(
    z.object({
      group: z.string(),
      statement: z.string(),
      daysAgo: z.number().int().nonnegative(),
      time: z.string().regex(/^\d{2}:\d{2}$/),
    }),
  ),
  evidence: z.array(
    z.object({
      group: z.string(),
      daysAgo: z.number().int().nonnegative(),
      time: z.string().regex(/^\d{2}:\d{2}$/),
    }),
  ),
  revision: z.object({
    group: z.string(),
    daysAgo: z.number().int().nonnegative(),
    time: z.string().regex(/^\d{2}:\d{2}$/),
    cause: z.string(),
    stage: z.string(),
    rationale: z.string(),
  }),
  action: z.object({
    measure: z.string(),
    dueDaysAgo: z.number().int(),
    implementedDaysAgo: z.number().int().nonnegative(),
    implementedTime: z.string().regex(/^\d{2}:\d{2}$/),
    status: z.string(),
  }),
});

function bangkokToday() {
  return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
}
function bangkokDay(daysAgo: number) {
  return new Date(
    Date.parse(bangkokToday() + 'T00:00:00+07:00') -
      daysAgo * dayMs +
      7 * 3600000,
  )
    .toISOString()
    .slice(0, 10);
}
function bangkokStamp(daysAgo: number, time: string) {
  const value = Date.parse(bangkokDay(daysAgo) + 'T' + time + ':00+07:00');
  return new Date(Math.min(value, Date.now() - 60000)).toISOString();
}
function loadComplaints() {
  return complaintFixtures.parse(
    JSON.parse(readFileSync('database/complaints.json', 'utf8')),
  );
}
function loadInvestigation() {
  return investigationFixtures.parse(
    JSON.parse(readFileSync('database/investigation.json', 'utf8')),
  );
}

export async function initializeDemo(tx: EntityManager) {
  await tx.query('select pg_advisory_xact_lock(451237)');
  await tx.query(
    'create table if not exists migrations(id text primary key, applied_at timestamptz default now())',
  );
  const applied = await tx.query<unknown[]>(
    "select id from migrations where id='001'",
  );
  if (!applied.length) {
    await tx.query(readFileSync('database/001-initial.sql', 'utf8'));
    await setAuditContext(tx, 'SYSTEM', 'ข้อมูลสาธิต', 'seed-001');

    await seedAccountsAndGroups(tx);
    await seedComplaints(tx);
    await seedInvestigation(tx);
    await tx.query("insert into migrations(id) values ('001')");
  }
  if (
    !(await tx.query<unknown[]>("SELECT id FROM migrations WHERE id='002'"))
      .length
  ) {
    await setAuditContext(tx, 'SYSTEM', 'Resolve', 'seed-002');
    await tx.query(readFileSync('database/002-resolve.sql', 'utf8'));
    await tx.query("INSERT INTO migrations(id) VALUES ('002')");
  }
  if (
    !(await tx.query<unknown[]>("SELECT id FROM migrations WHERE id='003'"))
      .length
  ) {
    await setAuditContext(tx, 'SYSTEM', 'Resolve', 'seed-003');
    await tx.query(readFileSync('database/003-board.sql', 'utf8'));
    await tx.query("INSERT INTO migrations(id) VALUES ('003')");
  }
  if (
    !(await tx.query<unknown[]>("SELECT id FROM migrations WHERE id='004'"))
      .length
  ) {
    await setAuditContext(tx, 'SYSTEM', 'Resolve', 'seed-004');
    await tx.query(readFileSync('database/004-layout.sql', 'utf8'));
    await tx.query("INSERT INTO migrations(id) VALUES ('004')");
  }
  if (
    !(await tx.query<unknown[]>("SELECT id FROM migrations WHERE id='005'"))
      .length
  ) {
    await setAuditContext(tx, 'SYSTEM', 'Resolve', 'seed-005');
    await tx.query(readFileSync('database/005-park.sql', 'utf8'));
    await tx.query("INSERT INTO migrations(id) VALUES ('005')");
  }
  if (
    !(await tx.query<unknown[]>("SELECT id FROM migrations WHERE id='006'"))
      .length
  ) {
    await setAuditContext(tx, 'SYSTEM', 'Resolve', 'seed-006');
    await ensureGeneralComplaints(tx);
    await tx.query("INSERT INTO migrations(id) VALUES ('006')");
  }
  if (
    !(await tx.query<unknown[]>("SELECT id FROM migrations WHERE id='007'"))
      .length
  ) {
    await setAuditContext(tx, 'SYSTEM', 'Resolve', 'seed-007');
    await tx.query(readFileSync('database/007-close.sql', 'utf8'));
    await tx.query("INSERT INTO migrations(id) VALUES ('007')");
  }
  await alignSeedClock(tx);
}

async function seedAccountsAndGroups(tx: EntityManager) {
  for (const [role, name] of [
    ['Agent', 'ณิชา พัฒน์'],
    ['Owner', 'ธนา วงศ์ชัย'],
    ['Admin', 'อรทัย ศรีสุข'],
  ]) {
    await tx.query(
      'insert into users(email,name,role,password_hash) values($1,$2,$3,$4)',
      [
        role.toLowerCase() + '@demo.local',
        name,
        role.toUpperCase(),
        await hash('Demo' + role + '!26'),
      ],
    );
  }

  for (const group of demoGroups)
    await tx.query(
      'insert into groups(id,name,criteria,owner) values ($1,$2,$3,$4)',
      [...group, owner],
    );
}

async function seedComplaints(tx: EntityManager) {
  const rows = loadComplaints();
  for (const r of rows)
    await tx.query(
      'insert into complaints(id,received_at,channel,description,symptom,ordered,invoice,delivery_note,received,status,group_id,missing) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
      [
        r.code,
        bangkokStamp(r.daysAgo, r.time),
        r.channel,
        r.description,
        r.symptom,
        r.ordered,
        r.invoice,
        r.deliveryNote,
        r.received,
        r.status,
        r.group,
        r.missingInfo,
      ],
    );
  await tx.query("select setval('complaint_number',$1)", [
    Math.max(...rows.map((row) => Number(row.code.slice(2)))),
  ]);
}

async function ensureGeneralComplaints(tx: EntityManager) {
  const [service] = demoGroups.filter((group) => group[0] === 'E');
  await tx.query(
    `INSERT INTO groups(id,name,criteria,owner,board_order)
     SELECT $1,$2,$3,$4, COALESCE((SELECT MAX(board_order) FROM groups),0)+1
     WHERE NOT EXISTS (SELECT 1 FROM groups WHERE id=$1)`,
    [...service, owner],
  );
  const rows = loadComplaints();
  for (const row of rows.filter(
    (item) => item.group === 'E' || item.symptom === 'OTHER',
  )) {
    const found = await tx.query<unknown[]>(
      'SELECT 1 FROM complaints WHERE description=$1',
      [row.description],
    );
    if (found.length) continue;
    const { number } = await requiredRow<{ number: string }>(
      tx,
      "SELECT nextval('complaint_number')::text AS number",
    );
    const id = 'C-' + number.padStart(3, '0');
    await tx.query(
      'INSERT INTO complaints(id,received_at,channel,description,symptom,ordered,invoice,delivery_note,received,status,group_id,missing,work_phase) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
      [
        id,
        bangkokStamp(row.daysAgo, row.time),
        row.channel,
        row.description,
        row.symptom,
        row.ordered,
        row.invoice,
        row.deliveryNote,
        row.received,
        row.status,
        row.group,
        row.missingInfo,
        row.group ? 'WAIT' : null,
      ],
    );
  }
}

async function seedInvestigation(tx: EntityManager) {
  const investigation = loadInvestigation();
  for (const item of investigation.hypotheses)
    await tx.query(
      'insert into hypotheses(group_id,statement,author,created_at) values ($1,$2,$3,$4)',
      [
        item.group,
        item.statement,
        owner,
        bangkokStamp(item.daysAgo, item.time),
      ],
    );
  const evidence = evidenceFixtures.parse(
    JSON.parse(readFileSync('database/evidence.json', 'utf8')),
  );
  // The initial dataset has one hypothesis per group. Resolve it via the source complaint.
  const complaints = loadComplaints();
  for (const item of evidence.filter((row) => row.phase === 'seed')) {
    const group = complaints.find((row) => row.code === item.complaint)?.group;
    const stamp = investigation.evidence.find((row) => row.group === group)!;
    await requiredRow(
      tx,
      `
      INSERT INTO evidence(hypothesis_id, complaint_id, ref, observation, stance, author, created_at)
      SELECT h.id, c.id, $2, $3, 'FOR', $4, $5
      FROM complaints c JOIN hypotheses h ON h.group_id=c.group_id
      WHERE c.id=$1
      RETURNING id`,
      [
        item.complaint,
        item.reference,
        item.observation,
        owner,
        bangkokStamp(stamp.daysAgo, stamp.time),
      ],
    );
  }

  const revision = await requiredRow<{ id: number }>(
    tx,
    `
    INSERT INTO revisions(group_id, revision, hypothesis_id, cause, stage, rationale, citations, author, created_at)
    SELECT h.group_id, 1, h.id, $2, $3, $4,
           jsonb_agg(to_jsonb(e) ORDER BY e.id), $1, $5
    FROM hypotheses h JOIN evidence e ON e.hypothesis_id=h.id
    WHERE h.group_id=$6
    GROUP BY h.group_id, h.id
    RETURNING id`,
    [
      owner,
      investigation.revision.cause,
      investigation.revision.stage,
      investigation.revision.rationale,
      bangkokStamp(investigation.revision.daysAgo, investigation.revision.time),
      investigation.revision.group,
    ],
  );
  await tx.query("UPDATE groups SET state='CONFIRMED' WHERE id='A'");
  await tx.query(
    `INSERT INTO actions(revision_id, measure, owner, due, status, implemented_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      revision.id,
      investigation.action.measure,
      owner,
      bangkokDay(investigation.action.dueDaysAgo),
      investigation.action.status,
      bangkokStamp(
        investigation.action.implementedDaysAgo,
        investigation.action.implementedTime,
      ),
    ],
  );
}

async function alignSeedClock(tx: EntityManager) {
  await setAuditContext(tx, 'SYSTEM', 'ปรับวันข้อมูลสาธิต', 'seed-clock');
  for (const row of loadComplaints())
    await tx.query(
      'UPDATE complaints SET received_at=$2 WHERE id=$1 AND received_at IS DISTINCT FROM $2::timestamptz',
      [row.code, bangkokStamp(row.daysAgo, row.time)],
    );
  const investigation = loadInvestigation();
  for (const item of investigation.hypotheses)
    await tx.query(
      'UPDATE hypotheses SET created_at=$3 WHERE group_id=$1 AND statement=$2 AND created_at IS DISTINCT FROM $3::timestamptz',
      [item.group, item.statement, bangkokStamp(item.daysAgo, item.time)],
    );
  const seedEvidence = evidenceFixtures.parse(
    JSON.parse(readFileSync('database/evidence.json', 'utf8')),
  );
  for (const item of investigation.evidence)
    await tx.query(
      `UPDATE evidence SET created_at=$2
       WHERE ref = ANY($4)
         AND hypothesis_id IN (SELECT id FROM hypotheses WHERE group_id=$1 AND statement=$3)
         AND created_at IS DISTINCT FROM $2::timestamptz`,
      [
        item.group,
        bangkokStamp(item.daysAgo, item.time),
        investigation.hypotheses.find((row) => row.group === item.group)!
          .statement,
        seedEvidence
          .filter(
            (row) =>
              row.phase === 'seed' &&
              loadComplaints().find((c) => c.code === row.complaint)?.group ===
                item.group,
          )
          .map((row) => row.reference),
      ],
    );
  await tx.query(
    `UPDATE revisions SET created_at=$2
     WHERE group_id=$1 AND revision=1 AND created_at IS DISTINCT FROM $2::timestamptz`,
    [
      investigation.revision.group,
      bangkokStamp(investigation.revision.daysAgo, investigation.revision.time),
    ],
  );
  await tx.query(
    `UPDATE actions SET due=$2, implemented_at=$3
     WHERE measure=$1 AND (due IS DISTINCT FROM $2::date OR implemented_at IS DISTINCT FROM $3::timestamptz)`,
    [
      investigation.action.measure,
      bangkokDay(investigation.action.dueDaysAgo),
      bangkokStamp(
        investigation.action.implementedDaysAgo,
        investigation.action.implementedTime,
      ),
    ],
  );
}
