import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import type { ClientRequest } from '../common/request';
import { LogsService } from './logs.service';

export function publicError(error: unknown) {
  if (error instanceof HttpException) {
    const status = error.getStatus();
    return { status, message: status === 404 ? 'ไม่พบข้อมูลที่ระบุ' : error.message };
  }
  if (error instanceof ZodError) {
    const field = String(error.issues[0]?.path[0] ?? '');
    if (field === 'citations')
      return { status: 422, message: 'เลือกหลักฐานสนับสนุนก่อนยืนยัน' };
    return { status: 400, message: 'ตรวจสอบข้อมูลอีกครั้ง ' + field };
  }
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    error.code === '23505'
  ) {
    return { status: 409, message: 'ข้อมูลนี้มีอยู่แล้ว' };
  }
  return { status: 500, message: 'ระบบขัดข้อง กรุณาลองอีกครั้ง' };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logs: LogsService) {}

  async catch(error: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<ClientRequest>();
    const { status, message } = publicError(error);
    await this.logs.record(req, 'ERROR', status + ' ' + message);
    ctx
      .getResponse<Response>()
      .status(status)
      .json({ message, requestId: req.requestId });
  }
}
