import type { Amounts, Complaint, Group, User } from './complaint.type';

type Versioned = { id: string; version: number };
export type SuggestionInput = Amounts & Pick<Complaint, 'symptom'>;
type Intake = SuggestionInput & Pick<Complaint, 'received_at' | 'channel' | 'description'> & { sku: string; order_no: string; missing?: string };
export type Command =
    | (Intake & { type: 'create'; group?: string })
    | (Intake & Versioned & { type: 'edit'; group: string | null; reason: string })
    | { type: 'group'; name: string; criteria: string; owner: string }
    | { type: 'reorder'; phase: Group['phase']; ids: string[]; cards: string[] }
    | { type: 'department'; name: string; department?: number; version?: number }
    | (User & { type: 'employee'; department: number; active: boolean; password?: string; version?: number })
    | (Versioned &
          (
              | { type: 'review'; status: Complaint['status']; group: string | null; reason: string }
              | { type: 'process'; phase: Group['phase'] }
              | { type: 'plan'; owner: string; priority: 'สูง' | 'กลาง' | 'ต่ำ'; due: string | null; blocker: string }
              | { type: 'task'; owner: string; title: string; due: string | null }
              | { type: 'toggle'; task: number; done: boolean }
              | { type: 'hypothesis'; statement: string }
              | { type: 'evidence'; hypothesis: number; complaint: string; ref: string; observation: string; stance: 'FOR' | 'AGAINST' }
              | { type: 'confirm'; hypothesis: number; citations: number[]; cause: string; stage: string; rationale: string }
              | { type: 'reopen'; reason: string }
              | { type: 'action'; measure: string; category: 'แก้ไข' | 'ป้องกัน'; owner: string; due: string }
              | { type: 'progress'; action: number; status: 'IN_PROGRESS' | 'IMPLEMENTED' | 'REVIEWED'; implemented_at?: string; outcome?: string }
              | ({ type: 'facts'; reason: string } & Amounts)
          ));
