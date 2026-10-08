import { deserialize, serialize } from 'node:v8';
import '@testing-library/jest-dom';
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), false, console, true); // carrega .env.test quando NODE_ENV=test


if (typeof globalThis.structuredClone !== 'function') {
	globalThis.structuredClone = <T>(value: T): T => deserialize(serialize(value)) as T;
}
