import { hash, verify } from "@node-rs/argon2";

/** Hash a password using Argon2id. */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, {
    algorithm: 2, // Algorithm.Argon2id
  });
}

/** Verify a plaintext password against an Argon2id hash. */
export async function verifyPassword(
  passwordHash: string,
  password: string
): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
