import { hash } from '@node-rs/argon2';
import type { EntityManager } from 'typeorm';
import { requireCondition, requirePermission } from '../common/rules';
import { requiredRow } from '../database/transaction';
import type { CommandOf } from './command.schema';
import { requireOwner } from './groups.repository';
export async function manage(
  tx: EntityManager,
  c: CommandOf<'employee' | 'department'>,
  actor: string,
) {
  if (c.type === 'department') {
    return c.department
      ? requiredRow<{ id: string }>(
          tx,
          'UPDATE departments SET name=$1,version=version+1 WHERE id=$2 AND version=$3 RETURNING id::text',
          [c.name, c.department, c.version],
        )
      : requiredRow<{ id: string }>(
          tx,
          'INSERT INTO departments(name) VALUES($1) RETURNING id::text',
          [c.name],
        );
  }
  const email = c.email.toLowerCase();
  requirePermission(actor !== email || (c.active && c.role === 'ADMIN'));
  await requiredRow(tx, 'SELECT id FROM departments WHERE id=$1', [
    c.department,
  ]);
  const args = [email, c.name, c.role, c.department, c.active];
  if (c.version) {
    if (!c.active || c.role !== 'OWNER') {
      const owned = await tx.query<unknown[]>(
        'SELECT id FROM groups WHERE owner=$1',
        [email],
      );
      requireCondition(!owned.length, 'กรุณาโอนกลุ่มให้ผู้รับผิดชอบคนอื่นก่อน');
    }
    await requiredRow(
      tx,
      'UPDATE users SET name=$2,role=$3,department=$4,active=$5,version=version+1 WHERE email=$1 AND version=$6 RETURNING email',
      [...args, c.version],
    );
    if (email !== actor)
      await tx.query("DELETE FROM session WHERE sess->'user'->>'email'=$1", [
        email,
      ]);
  } else {
    requireCondition(c.password, 'ต้องกำหนดรหัสผ่าน');
    await tx.query(
      'INSERT INTO users(email,name,role,department,active,password_hash) VALUES($1,$2,$3,$4,$5,$6)',
      [...args, await hash(c.password)],
    );
  }
  return { id: email };
}
export async function plan(
  tx: EntityManager,
  c: CommandOf<'plan' | 'task' | 'toggle'>,
) {
  if (c.type === 'plan') {
    await requireOwner(tx, c.owner);
    await tx.query(
      'UPDATE groups SET owner=$2,priority=$3,due=$4,blocker=$5 WHERE id=$1',
      [c.id, c.owner, c.priority, c.due, c.blocker],
    );
  } else if (c.type === 'task') {
    await requiredRow(
      tx,
      "SELECT email FROM users WHERE active AND role!='ADMIN' AND email=$1",
      [c.owner],
    );
    await tx.query(
      'INSERT INTO tasks(group_id,title,owner,due) VALUES($1,$2,$3,$4)',
      [c.id, c.title, c.owner, c.due],
    );
  } else
    await requiredRow(
      tx,
      'UPDATE tasks SET done=$3 WHERE group_id=$1 AND id=$2 RETURNING id',
      [c.id, c.task, c.done],
    );
}
