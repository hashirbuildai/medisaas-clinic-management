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
  get(key: string, type: 'text'): Promise<string | null>;
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { expirationTtl?: number; metadata?: Record<string, unknown> }
  ): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface R2HTTPMetadata {
  contentType?: string;
  contentDisposition?: string;
}

export interface R2ObjectBody {
  body: ReadableStream<Uint8Array>;
  size: number;
  httpMetadata?: R2HTTPMetadata;
}

export interface R2Bucket {
  put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | ArrayBufferView | string | Blob,
    options?: { httpMetadata?: R2HTTPMetadata }
  ): Promise<unknown>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string): Promise<void>;
}

export interface Env {
  DB: D1Database;
  SESSIONS: KVNamespace;
  FILES_KV?: KVNamespace;
  FILES?: R2Bucket;
  PLATFORM_SETUP_TOKEN?: string;
}

export type UserRole =
  | 'platform_admin'
  | 'super_admin'
  | 'admin'
  | 'doctor'
  | 'receptionist'
  | 'nurse'
  | 'Admin'
  | 'Doctor'
  | 'Receptionist'
  | 'Nurse';

export interface SessionData {
  userId: string;
  clinicId: string;
  clinicSlug?: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  doctorId?: string | null;
  mustChangePassword?: boolean;
  guidanceSeen?: boolean;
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
