import { z } from 'zod';

export const pagination = {
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
};

export function validRange({ from, to }: { from?: string; to?: string }) {
  return !from || !to || from <= to;
}
