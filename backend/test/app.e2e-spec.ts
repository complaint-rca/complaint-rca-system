import request from 'supertest';
import { z } from 'zod';

const numbered = z.array(z.object({ id: z.number() }));
const workspace = z.object({
  groups: z.array(
    z.object({ id: z.string(), version: z.number(), state: z.string() }),
  ),
  revisions: z.array(z.object({ group_id: z.string() })),
  hypotheses: numbered,
  evidence: numbered,
  actions: numbered,
});
const created = z.object({ id: z.string() });

const port = z.coerce
  .number()
  .int()
  .min(1)
  .max(65535)
  .default(4000)
  .parse(process.env.TEST_API_PORT);
const origin = process.env.TEST_ORIGIN || 'http://localhost:3000';
const url = 'http://localhost:' + port;
const send = (
  client: ReturnType<typeof request.agent>,
  path: string,
  body: object,
) =>
  client
    .post('/api/' + path)
    .set('Origin', origin)
    .set('X-RCA', '1')
    .send(body);
const agent = request.agent(url),
  owner = request.agent(url),
  admin = request.agent(url);
const write = (client: typeof agent, body: object) =>
  send(client, 'commands', body);
const testName = 'QA ' + Date.now();
beforeAll(async () => {
  await request(url).get('/health').expect(200, { status: 'ok', demo: true });
  for (const [role, client] of [
    ['Agent', agent],
    ['Owner', owner],
    ['Admin', admin],
  ] as const) {
    await send(client, 'login', {
      email: role.toLowerCase() + '@demo.local',
      password: 'Demo' + role + '!26',
    }).expect(201);
  }
});
test('session lifecycle and required request headers', async () => {
  const client = request.agent(url);
  await client.get('/api/me').expect(401);
  await send(client, 'login', {
    email: 'agent@demo.local',
    password: 'DemoAgent!26',
  }).expect(201);
  const profile = await client.get('/api/me').expect(200);
  expect(profile.body).toMatchObject({ role: 'AGENT' });
  expect(profile.body).not.toHaveProperty('password_hash');
  await client.post('/api/logout').set('Origin', origin).send({}).expect(403);
  await client.get('/api/me').expect(200);
  await send(client, 'logout', {}).expect(201);
  await client.get('/api/me').expect(401);
});

test('status tabs share the same filtered counts, even when the selected tab is empty', async () => {
  const response = await agent
    .get('/api/complaints?q=C-002&status=NEW&channel=LINE')
    .expect(200);
  expect(response.body).toEqual({
    total: 0,
    items: [],
    counts: [{ status: 'GROUPED', n: 1 }],
  });
  await agent.get('/api/complaints?from=2026-06-02&to=2026-06-01').expect(400);
});

test('permissions, Bangkok dates, empty evidence and error history', async () => {
  await request(url).get('/api/workspace').expect(401);
  await agent.get('/api/logs?kind=ERROR').expect(403);
  const bangkokDay = (daysAgo: number) =>
    new Date(Date.now() + 7 * 3600000 - daysAgo * 86400000)
      .toISOString()
      .slice(0, 10);
  const result = await agent
    .get(
      '/api/complaints?from=' +
        bangkokDay(6) +
        '&to=' +
        bangkokDay(0) +
        '&group=A',
    )
    .expect(200);
  expect(result.body).toMatchObject({ total: 2 });
  const snapshot = await owner.get('/api/workspace').expect(200);
  const version = workspace
    .parse(snapshot.body)
    .groups.find((g) => g.id === 'B')!.version;
  const body = {
    type: 'confirm',
    id: 'B',
    version,
    hypothesis: 2,
    citations: [1],
    stage: 'จ่ายสินค้า',
    cause: 'ทดสอบ',
    rationale: 'เอกสาร',
  };
  await write(agent, { ...body, version: version + 1 }).expect(403);
  const err = await write(owner, { ...body, citations: [] }).expect(422);
  await write(owner, body).expect(422);
  const logs = await admin
    .get(
      '/api/logs?kind=ERROR&q=' +
        z.object({ requestId: z.string() }).parse(err.body).requestId,
    )
    .expect(200);
  expect(logs.body).toHaveLength(1);
});
test('owner decisions, conflicting edits, evidence, review and measures', async () => {
  const group = await write(agent, {
    type: 'group',
    name: testName,
    owner: 'owner@demo.local',
    criteria: 'ทดสอบรีวิว',
  }).expect(201);
  const id = created.parse(group.body).id;
  const c = await write(agent, {
    type: 'create',
    description: testName,
    received_at: '2025-02-01T00:00:00Z',
    channel: 'PHONE',
    symptom: 'SHORTAGE',
    ordered: 10,
    invoice: null,
    delivery_note: 10,
    received: 8,
  }).expect(201);
  await write(agent, {
    type: 'create',
    description: testName + ' general',
    received_at: '2025-02-02T00:00:00Z',
    channel: 'WEB',
  }).expect(201);
  const complaint = created.parse(c.body).id;
  const assign = {
    type: 'review',
    id: complaint,
    version: 1,
    group: id,
    status: 'GROUPED',
    reason: 'ยืนยันยอด',
  };
  const results = await Promise.all([
    write(agent, assign),
    write(owner, assign),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const groupData = async () => {
    const body = workspace.parse(
      (await owner.get('/api/workspace').expect(200)).body,
    );
    const version = body.groups.find((g) => g.id === id)!.version;
    return { body, version };
  };
  const update = async (data: object) =>
    write(owner, { id, version: (await groupData()).version, ...data });
  expect(
    (await update({ type: 'hypothesis', statement: 'ยอดไม่ครบ' })).status,
  ).toBe(201);
  const hypothesis = (await groupData()).body.hypotheses[0].id;
  expect(
    (
      await update({
        type: 'evidence',
        hypothesis,
        complaint,
        ref: 'QA-01',
        observation: 'พบกล่องค้าง',
        stance: 'FOR',
      })
    ).status,
  ).toBe(201);
  const proof = (await groupData()).body.evidence[0].id;
  const confirm = {
    type: 'confirm',
    hypothesis,
    citations: [proof],
    stage: 'โหลด',
    cause: 'โหลดไม่ครบ',
    rationale: 'พบสินค้าค้าง',
  };
  expect((await update(confirm)).status).toBe(201);
  expect(
    (
      await update({
        type: 'action',
        measure: 'ตรวจยอด',
        owner: 'owner@demo.local',
        due: '2027-05-01',
      })
    ).status,
  ).toBe(201);
  const action = (await groupData()).body.actions[0].id;
  for (const status of ['IN_PROGRESS', 'IMPLEMENTED', 'REVIEWED']) {
    expect(
      (
        await update({
          type: 'progress',
          action,
          status,
          implemented_at: '2026-06-08T00:00:00+07:00',
          outcome: 'ตรวจแล้ว',
        })
      ).status,
    ).toBe(201);
  }
  expect((await update({ type: 'reopen', reason: 'พบเอกสารใหม่' })).status).toBe(
    201,
  );
  expect(
    (await update({ ...confirm, cause: 'ตรวจพบข้อผิดพลาดที่ด่าน' })).status,
  ).toBe(201);
  await write(agent, {
    ...assign,
    version: 2,
    status: 'NEEDS_INFO',
    group: null,
    reason: 'รอเลขรถ',
  }).expect(201);
  const { body } = await groupData();
  expect(body.groups.find((g) => g.id === id)?.state).toBe('REVIEW_REQUIRED');
  expect(
    body.revisions.filter((r: { group_id: string }) => r.group_id === id),
  ).toHaveLength(2);
}, 30000);
test('organization permissions, session revocation and redacted audit', async () => {
  const dept = { type: 'department', name: testName + ' org' };
  await write(agent, dept).expect(403);
  const department = Number(
    created.parse((await write(admin, dept).expect(201)).body).id,
  );
  const email = 'qa' + Date.now() + '@demo.local';
  const employee = {
    type: 'employee',
    department,
    email,
    role: 'AGENT',
    name: testName,
    active: true,
  };
  const password = 'DemoOnly!' + Date.now();
  await write(admin, { ...employee, password }).expect(201);
  const client = request.agent(url);
  await send(client, 'login', { email, password }).expect(201);
  await client.get('/api/me').expect(200);
  await write(admin, { ...employee, active: false, version: 1 }).expect(201);
  await client.get('/api/me').expect(401);
  await send(client, 'login', { email, password }).expect(401);
  const logs = await admin.get('/api/logs?kind=AUDIT&q=' + email).expect(200);
  expect(logs.body).toHaveLength(2);
  expect(JSON.stringify(logs.body)).not.toContain('password');
  expect(JSON.stringify(logs.body)).not.toContain(password);
});
test('direct grouping, editing, task assignment and board phase', async () => {
  const group = created.parse(
    (
      await write(agent, {
        type: 'group',
        name: testName + ' board',
        owner: 'owner@demo.local',
        criteria: 'QA',
      }).expect(201)
    ).body,
  ).id;
  const fields = {
    channel: 'WEB',
    received_at: '2025-01-01T00:00:00Z',
    ordered: 2,
    invoice: null,
    delivery_note: 2,
    received: 1,
    symptom: 'SHORTAGE',
    description: testName,
    order_no: 'SO-QA',
    sku: 'SKU-TEST',
  };
  const id = created.parse(
    (await write(agent, { type: 'create', ...fields, group }).expect(201)).body,
  ).id;
  await write(agent, {
    type: 'edit',
    ...fields,
    group,
    id,
    version: 1,
    description: 'edited',
    reason: 'QA',
  }).expect(201);
  await write(agent, {
    type: 'edit',
    ...fields,
    group,
    id,
    version: 1,
    reason: 'QA',
  }).expect(409);
  const task = {
    type: 'task',
    title: 'QA',
    due: null,
    owner: 'agent@demo.local',
    id: group,
    version: 3,
  };
  await write(agent, task).expect(403);
  await write(owner, task).expect(201);
  const state = z
    .object({
      tasks: z.array(z.object({ id: z.number(), group_id: z.string() })),
      groups: z.array(z.object({ id: z.string(), phase: z.string() })),
    })
    .parse((await owner.get('/api/workspace')).body);
  expect(state.groups.find((g) => g.id === group)?.phase).toBe('WAIT');
  await write(agent, {
    type: 'toggle',
    id: group,
    task: state.tasks.find((t) => t.group_id === group)!.id,
    version: 4,
    done: true,
  }).expect(201);
  await write(owner, {
    type: 'action',
    id: group,
    version: 5,
    measure: 'QA',
    owner: 'owner@demo.local',
    due: '2028-01-01',
  }).expect(422);
});

test('board ordering records the previous and new layout', async () => {
  const cards = ['group:A', 'group:B'];
  await write(agent, { type: 'reorder', phase: 'WAIT', ids: [], cards }).expect(
    201,
  );
  const history = await admin
    .get('/api/logs?kind=AUDIT&entity=board_layout')
    .expect(200);
  const entries = z
    .array(
      z.object({
        entity: z.string(),
        record: z.string(),
        actor: z.string(),
        old_data: z.unknown(),
        new_data: z.unknown(),
      }),
    )
    .parse(history.body);
  expect(entries[0]).toMatchObject({
    entity: 'board_layout',
    record: 'WAIT',
    actor: 'agent@demo.local',
    old_data: [],
    new_data: [
      { card_key: 'group:A', position: 1 },
      { card_key: 'group:B', position: 2 },
    ],
  });
});
