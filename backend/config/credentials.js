const required = [
    'MONGO_URI',
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
    'JWT_SECRET',
];

export function validateCredentials(env) {
    const missing = required.filter((key) => !env[key]?.trim());
    if (missing.length) {
        throw new Error(`Missing required credentials: ${missing.join(', ')}`);
    }
    if (Buffer.byteLength(env.JWT_SECRET.trim(), 'utf8') < 32) {
        throw new Error('JWT_SECRET must contain at least 32 bytes. Generate a new random secret.');
    }
}
