import { readFileSync } from "node:fs";
import { join } from "node:path";

export type TestUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: "ADMIN" | "VENDEDOR" | "ENTREGADOR";
  active: boolean;
};

const csv = readFileSync(join(__dirname, "users.csv"), "utf8");

export const testUsers = csv
  .trim()
  .split("\n")
  .slice(1)
  .map((line) => {
    const [id, name, email, password, role, active] = line
      .split(",")
      .map((value) => value.trim());

    return {
      id,
      name,
      email,
      password,
      role: role as TestUser["role"],
      active: active === "true",
    } satisfies TestUser;
  });

export const usersByRole = Object.fromEntries(
  testUsers.map((user) => [user.role, user]),
) as Record<TestUser["role"], TestUser>;

export const inactiveUser = testUsers.find((user) => !user.active) as TestUser;
