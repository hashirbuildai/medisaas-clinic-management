export type UserRole = 'Admin' | 'Doctor' | 'Receptionist' | 'Nurse';

export interface D1Meta {
  changes?: number;
  last_row_id?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

export interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  DB: D1Database;
  SESSIONS: KVNamespace;
}

export interface SessionData {
  userId: string;
  clinicId: string;
  name: string;
  email: string;
  role: UserRole;
  doctorId?: string | null;
  createdAt: string;
}

export interface EventContext<TParams = Record<string, string>> {
  request: Request;
  env: Env;
  params: TParams;
}

export type PagesFunction<TParams = Record<string, string>> = (
  context: EventContext<TParams>
) => Response | Promise<Response>;
