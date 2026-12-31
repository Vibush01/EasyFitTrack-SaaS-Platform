import { createServer } from 'node:http';
import { v2 as cloudinary } from 'cloudinary';
import express from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import authRoutes from '../../routes/auth.js';
import Admin from '../../models/Admin.js';
import Gym from '../../models/Gym.js';
import Member from '../../models/Member.js';
import Trainer from '../../models/Trainer.js';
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

describe('Public account registration', () => {
    const relationshipId = '507f1f77bcf86cd799439011';
    const credentials = { email: 'signup@example.com', password: 'SampleTestPassword123' };
    const gymFields = {
        ...credentials,
        role: 'gym',
        gymName: 'Sample Gym',
        address: '12 Example Road',
        ownerName: 'Sample Owner',
        ownerEmail: 'owner@example.com',
    };

    function captureAccountSave(Model) {
        vi.spyOn(Model, 'findOne').mockResolvedValue(null);
        vi.spyOn(EventLog.prototype, 'save').mockResolvedValue();
        return vi.spyOn(Model.prototype, 'save').mockImplementation(async function () {
            await this.validate();
            return this;
        });
    }

    it('creates a member without a gym or active membership', async () => {
        const save = captureAccountSave(Member);
        const response = await request(server).post('/api/auth/register').send({
            ...credentials,
            role: 'member',
            name: 'Sample Member',
            contact: '5550100',
            _id: relationshipId,
            gym: relationshipId,
            membership: { duration: '1 year', endDate: '2099-01-01' },
        });

        expect(response.status).toBe(201);
        expect(save).toHaveBeenCalledOnce();
        const [member] = save.mock.contexts;
        expect(member.id).not.toBe(relationshipId);
        expect(member.contact).toBe('5550100');
        expect(member.gym).toBeNull();
        expect(member.membershipStatus).toBe('none');
    });

    it('creates a trainer without a gym or coaching clients from multipart signup', async () => {
        const save = captureAccountSave(Trainer);
        const response = await request(server).post('/api/auth/register').field({
            ...credentials,
            role: 'trainer',
            name: 'Sample Trainer',
            contact: '5550101',
            experienceYears: '2',
            experienceMonths: '6',
            gym: relationshipId,
            personalClients: [relationshipId],
        });

        expect(response.status).toBe(201);
        expect(save).toHaveBeenCalledOnce();
        const [trainer] = save.mock.contexts;
        expect(trainer.experienceYears).toBe(2);
        expect(trainer.experienceMonths).toBe(6);
        expect(trainer.gym).toBeNull();
        expect(trainer.personalClients).toHaveLength(0);
    });

    it('creates a gym with an empty roster and no existing join requests', async () => {
        const save = captureAccountSave(Gym);
        const response = await request(server).post('/api/auth/register').send({
            ...gymFields,
            members: [relationshipId],
            trainers: [relationshipId],
            joinRequests: [relationshipId],
        });

        expect(response.status).toBe(201);
        expect(save).toHaveBeenCalledOnce();
        const [gym] = save.mock.contexts;
        expect(gym.gymName).toBe('Sample Gym');
        expect(gym.members).toHaveLength(0);
        expect(gym.trainers).toHaveLength(0);
        expect(gym.joinRequests).toHaveLength(0);
    });

    it('stores a gym photo from a multipart signup', async () => {
        const save = captureAccountSave(Gym);
        const photo = Buffer.from('photo fixture');
        const photoUrl = 'https://example.com/gym-photo.png';
        const upload = vi
            .spyOn(cloudinary.uploader, 'upload_stream')
            .mockImplementation((_options, callback) => ({
                end(bytes) {
                    expect(bytes).toEqual(photo);
                    callback(null, { secure_url: photoUrl });
                },
            }));

        const response = await request(server)
            .post('/api/auth/register')
            .field(gymFields)
            .attach('photos', photo, 'gym-photo.png');

        expect(response.status).toBe(201);
        expect(upload).toHaveBeenCalledWith({ folder: 'gym_photos' }, expect.any(Function));
        expect(save).toHaveBeenCalledOnce();
        const [gym] = save.mock.contexts;
        expect(gym.photos).toEqual([photoUrl]);
    });
});
