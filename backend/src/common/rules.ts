import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';

export function requirePermission(allowed: boolean): void {
  if (!allowed) throw new ForbiddenException('คุณไม่มีสิทธิ์ทำรายการนี้');
}

export function requireCondition(
  condition: unknown,
  message: string,
): asserts condition {
  if (!condition) throw new UnprocessableEntityException(message);
}

export function checkVersion(actual: number, expected: number) {
  if (actual !== expected)
    throw new ConflictException('มีผู้แก้ไขข้อมูลนี้แล้ว กรุณาเทียบข้อมูลล่าสุดกับร่างของคุณ');
}
