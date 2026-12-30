import { createServer } from 'node:http';
import express from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import authRoutes from '../../routes/auth.js';
import Admin from '../../models/Admin.js';
import EventLog from '../../models/EventLog.js';

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
const server = createServer(app);

beforeAll(async () => {
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
});

afterAll(async () => {
    if (server.listening) {
        await new Promise((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
        });
    }
});

const adminCredentials = {
    role: 'admin',
    email: 'admin@example.com',
    password: 'SampleTestPassword123',
};

afterEach(() => {
    vi.restoreAllMocks();
});

describe('Administrator authentication', () => {
    it.each(['JSON', 'multipart'])('rejects public admin signup via %s', async (format) => {
        const findAdmin = vi.spyOn(Admin, 'findOne').mockResolvedValue(null);
        const saveAdmin = vi.spyOn(Admin.prototype, 'save').mockResolvedValue();
        const saveEvent = vi.spyOn(EventLog.prototype, 'save').mockResolvedValue();
        const signup = request(server).post('/api/auth/register');
        const form = { name: 'Sample Admin', ...adminCredentials };
        const response = await (format === 'JSON' ? signup.send(form) : signup.field(form));

        expect(response.status).toBe(400);
        expect(response.body.errors).toContainEqual({ field: 'role', message: 'Invalid role' });
        expect(response.body).not.toHaveProperty('token');
        expect(findAdmin).not.toHaveBeenCalled();
        expect(saveAdmin).not.toHaveBeenCalled();
        expect(saveEvent).not.toHaveBeenCalled();
    });

    it('allows an existing administrator to log in', async () => {
        const admin = new Admin({ name: 'Existing Admin', email: adminCredentials.email });
        const matchPassword = vi.spyOn(admin, 'matchPassword').mockResolvedValue(true);
        vi.spyOn(Admin, 'findOne').mockResolvedValue(admin);
        vi.spyOn(EventLog.prototype, 'save').mockResolvedValue();

        const response = await request(server).post('/api/auth/login').send(adminCredentials);

        expect(response.status).toBe(200);
        expect(matchPassword).toHaveBeenCalledWith(adminCredentials.password);
        expect(response.body.user.role).toBe('admin');
        expect(typeof response.body.token).toBe('string');
    });
});
