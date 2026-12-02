// src/mobile/libsql-driver.ts
//
// Wrapper fino sobre @capawesome/capacitor-libsql para permitir:
// 1. Uso direto do plugin nativo no Android/iOS (local.db / embedded replica).
// 2. Injeção de driver em memória nos testes Jest.

import {
  Libsql,
  type ConnectOptions,
  type ConnectResult,
  type ExecuteBatchOptions,
  type ExecuteOptions,
  type QueryOptions,
  type QueryResult,
  type SyncOptions,
  type Value,
} from "@capawesome/capacitor-libsql";

export type { Value };

export interface LocalSqlDriver {
  connect(options: ConnectOptions): Promise<ConnectResult>;
  execute(options: ExecuteOptions): Promise<void>;
  executeBatch(options: ExecuteBatchOptions): Promise<void>;
  query(options: QueryOptions): Promise<QueryResult>;
  sync(options: SyncOptions): Promise<void>;
}

export const capacitorLibsqlDriver: LocalSqlDriver = {
  connect: (options) => Libsql.connect(options),
  execute: (options) => Libsql.execute(options),
  executeBatch: (options) => Libsql.executeBatch(options),
  query: (options) => Libsql.query(options),
  sync: (options) => Libsql.sync(options),
};
