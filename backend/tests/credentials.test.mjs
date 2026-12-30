import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { validateCredentials } from '../config/credentials.js';

const credentials = {
    MONGO_URI: 'mongodb://localhost/test',
    CLOUDINARY_CLOUD_NAME: 'test',
    CLOUDINARY_API_KEY: 'test',
    CLOUDINARY_API_SECRET: randomBytes(32).toString('hex'),
    JWT_SECRET: randomBytes(32).toString('hex'),
};

test('accepts complete configuration', () => {
    assert.doesNotThrow(() => validateCredentials(credentials));
});

for (const key of Object.keys(credentials)) {
    test(`reports missing ${key} without printing other values`, () => {
        for (const value of [undefined, '', '   ']) {
            assert.throws(() => validateCredentials({ ...credentials, [key]: value }), {
                message: `Missing required credentials: ${key}`,
            });
        }
    });
}

test('rejects short or whitespace-padded keys without revealing them', () => {
    const short = randomBytes(10).toString('hex');
    assert.throws(
        () => validateCredentials({ ...credentials, JWT_SECRET: short.padEnd(64) }),
        (error) => error.message.includes('JWT_SECRET') && !error.message.includes(short),
    );
});
