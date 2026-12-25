import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const keyLength = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, keyLength)) as Buffer;
  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [algorithm, salt, expectedHex, extra] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !salt || !expectedHex || extra !== undefined) {
    return false;
  }

  const expected = Buffer.from(expectedHex, 'hex');
  if (expected.length !== keyLength) {
    return false;
  }

  const actual = (await scrypt(password, salt, keyLength)) as Buffer;
  return timingSafeEqual(actual, expected);
}
