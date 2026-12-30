import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';

// Test sessions must never use a deployment signing key.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const testConfig = dotenv.config({ path: '.env.test', processEnv: {} }).parsed;
const testUri = process.env.TEST_MONGO_URI || testConfig?.MONGO_URI;
if (testUri) {
    process.env.MONGO_URI = testUri;
} else {
    delete process.env.MONGO_URI;
}
