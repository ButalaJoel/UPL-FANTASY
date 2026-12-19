/** Privacy: download my data and delete my account (Data Protection and Privacy Act rights, store rules). */
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
const email = `privacy-${Date.now()}@example.test`;

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe('privacy', () => {
  it('exports my data without the password and deletes my account', async () => {
    const reg = await request(app).post('/api/auth/register').send({ email, displayName: 'Privacy Tester', password: 'password123' });
    expect(reg.status).toBe(201);
    const token = reg.body.token as string;
    const auth = { Authorization: `Bearer ${token}` };

    const exp = await request(app).get('/api/auth/me/export').set(auth);
    expect(exp.status).toBe(200);
    expect(exp.headers['content-disposition']).toContain('attachment');
    expect(exp.body.account.email).toBe(email);
    expect(exp.body.account).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(exp.body)).not.toContain('$2');

    expect((await request(app).delete('/api/auth/me').set(auth).send({ password: 'wrong-password' })).status).toBe(400);
    expect((await request(app).delete('/api/auth/me').set(auth).send({ password: 'password123' })).status).toBe(200);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    expect((await request(app).post('/api/auth/login').send({ email, password: 'password123' })).status).toBe(401);
  });

  it('refuses self-deletion for staff accounts', async () => {
    const token = (await request(app).post('/api/auth/login').send({ email: 'analyst.a@uplfantasy.test', password: 'uplfantasy123' })).body.token as string;
    const r = await request(app).delete('/api/auth/me').set('Authorization', `Bearer ${token}`).send({ password: 'uplfantasy123' });
    expect(r.status).toBe(409);
  });
});
