import { z } from 'zod';

const text = z.string().trim().min(1).max(2000);
const id = text.max(64);
const num = z.number().int().nonnegative().max(10000000).nullable();
const index = z.number().int().positive().max(2147483647);
const timestamp = z.iso.datetime({ offset: true });
const facts = { ordered: num, invoice: num, delivery_note: num, received: num };
export const channel = z.enum(['PHONE', 'EMAIL', 'LINE', 'WEB']);
export const status = z.enum(['NEW', 'GROUPED', 'NEEDS_INFO', 'CLOSED']);
export const phase = z.enum(['WAIT', 'ANALYZE', 'FIX', 'FOLLOW']);
const version = { id, version: index };
const reason = text;
const email = z.email().max(150);

export const intake = {
  order_no: z.string().trim().max(80).optional(),
  sku: z.string().trim().max(80).optional(),
  received_at: timestamp,
  channel,
  description: text,
  symptom: z.enum(['SHORTAGE', 'DAMAGED', 'LATE', 'OTHER']).default('OTHER'),
  ordered: num.default(null),
  invoice: num.default(null),
  delivery_note: num.default(null),
  received: num.default(null),
};
export const command = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('create'),
    ...intake,
    group: id.optional(),
    missing: text.optional(),
  }),
  z.strictObject({
    type: z.literal('edit'),
    ...version,
    order_no: z.string().trim().max(80).optional(),
    sku: z.string().trim().max(80).optional(),
    received_at: timestamp,
    channel,
    description: text,
    symptom: z.enum(['SHORTAGE', 'DAMAGED', 'LATE', 'OTHER']),
    ...facts,
    group: id.nullable(),
    missing: text.optional(),
    reason,
  }),
  z.strictObject({
    type: z.literal('department'),
    department: index.optional(),
    version: index.optional(),
    name: text.max(100),
  }),
  z.strictObject({
    type: z.literal('employee'),
    email,
    name: text.max(100),
    department: index,
    role: z.enum(['OWNER', 'AGENT', 'ADMIN']),
    active: z.boolean(),
    password: z.string().min(10).max(128).optional(),
    version: index.optional(),
  }),
  z.strictObject({
    type: z.literal('plan'),
    ...version,
    owner: email,
    priority: z.enum(['สูง', 'กลาง', 'ต่ำ']),
    due: z.iso.date().nullable(),
    blocker: z.string().trim().max(300),
  }),
  z.strictObject({
    type: z.literal('task'),
    ...version,
    title: text,
    owner: email,
    due: z.iso.date().nullable(),
  }),
  z.strictObject({
    type: z.literal('toggle'),
    ...version,
    task: index,
    done: z.boolean(),
  }),
  z.strictObject({ type: z.literal('facts'), ...version, ...facts, reason }),
  z.strictObject({
    type: z.literal('review'),
    ...version,
    group: id.nullable(),
    status,
    reason,
  }),
  z.strictObject({
    type: z.literal('process'),
    ...version,
    phase,
  }),
  z.strictObject({
    type: z.literal('reorder'),
    phase,
    ids: z.array(id).max(200).default([]),
    cards: z.array(text.max(80)).max(200).optional(),
  }),
  z.strictObject({
    type: z.literal('group'),
    name: text.max(100),
    criteria: text,
    owner: email,
  }),
  z.strictObject({
    type: z.literal('hypothesis'),
    ...version,
    statement: text,
  }),
  z.strictObject({
    type: z.literal('evidence'),
    ...version,
    hypothesis: index,
    complaint: id,
    ref: text,
    observation: text,
    stance: z.enum(['FOR', 'AGAINST']),
  }),
  z.strictObject({
    type: z.literal('confirm'),
    ...version,
    hypothesis: index,
    citations: z.array(index).min(1).max(100),
    cause: text,
    stage: text,
    rationale: text,
  }),
  z.strictObject({ type: z.literal('reopen'), ...version, reason }),
  z.strictObject({
    type: z.literal('action'),
    ...version,
    measure: text,
    category: z.enum(['แก้ไข', 'ป้องกัน']).default('ป้องกัน'),
    owner: email,
    due: z.iso.date(),
  }),
  z.strictObject({
    type: z.literal('progress'),
    ...version,
    action: index,
    status: z.enum(['IN_PROGRESS', 'IMPLEMENTED', 'REVIEWED']),
    implemented_at: timestamp.optional(),
    outcome: text.optional(),
  }),
]);

export type Command = z.infer<typeof command>;

export type CommandOf<T extends Command['type']> = Extract<
  Command,
  { type: T }
>;
export type ComplaintStatus = z.infer<typeof status>;
