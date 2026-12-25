import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { changePasswordSchema, forgotSchema, loginSchema, profileSchema, registerSchema, can } from '@kiwanja/core';
import { config } from '../config.js';
import { prisma } from '../db.js';
import { audit } from '../lib/audit.js';
import { requireAuth, signToken } from '../lib/auth.js';
import { HttpError, ah, badRequest, conflict, parse } from '../lib/http.js';
import { resetSchema } from '@kiwanja/core';

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.isTest ? 10_000 : 50, standardHeaders: true, legacyHeaders: false });

const publicUser = (u: { id: string; email: string; displayName: string; role: string; avatarColor: string; avatarUrl: string | null; favouriteClubId: string | null; followedClubIds?: string[]; followedPlayerIds?: string[]; clubAlertTypes?: string[]; notifyGoals: boolean; notifyDeadlines: boolean; createdAt: Date }) => ({
  id: u.id,
  email: u.email,
  displayName: u.displayName,
  role: u.role,
  avatarColor: u.avatarColor,
  avatarUrl: u.avatarUrl,
  favouriteClubId: u.favouriteClubId,
  followedClubIds: u.followedClubIds ?? [],
  followedPlayerIds: u.followedPlayerIds ?? [],
  clubAlertTypes: u.clubAlertTypes ?? [],
  notifyGoals: u.notifyGoals,
  notifyDeadlines: u.notifyDeadlines,
  createdAt: u.createdAt,
  canAccessOps: can(u.role as never, 'ops.access'),
});

authRouter.post(
  '/register',
  limiter,
  ah(async (req, res) => {
    const body = parse(registerSchema, req.body);
    const email = body.email.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
    const user = await prisma.user.create({ data: { email, displayName: body.displayName, passwordHash: await bcrypt.hash(body.password, 10) } });
    await audit(user.id, 'user.register', 'user', user.id);
    res.status(201).json({ token: signToken({ id: user.id, role: user.role as never }), user: publicUser(user) });
  }),
);

authRouter.post(
  '/login',
  limiter,
  ah(async (req, res) => {
    const body = parse(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) throw new HttpError(401, 'Email or password is incorrect', 'BAD_CREDENTIALS');
    if (!user.active) throw new HttpError(403, 'This account has been deactivated', 'INACTIVE');
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    res.json({ token: signToken({ id: user.id, role: user.role as never }), user: publicUser(user) });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    res.json({ user: publicUser(user) });
  }),
);

authRouter.patch(
  '/me',
  requireAuth,
  ah(async (req, res) => {
    const body = parse(profileSchema, req.body);
    const user = await prisma.user.update({ where: { id: req.user!.id }, data: body });
    res.json({ user: publicUser(user) });
  }),
);

/** Follow or unfollow a club or player. */
authRouter.post(
  '/me/follow',
  requireAuth,
  ah(async (req, res) => {
    const kind = req.body?.kind === 'player' ? 'player' : req.body?.kind === 'club' ? 'club' : null;
    const id = typeof req.body?.id === 'string' ? req.body.id : '';
    if (!kind || !id) throw badRequest('Send kind (club or player) and id');
    const exists = kind === 'club' ? await prisma.club.findUnique({ where: { id }, select: { id: true } }) : await prisma.player.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw badRequest(`Unknown ${kind}`);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    const field = kind === 'club' ? 'followedClubIds' : 'followedPlayerIds';
    const current = new Set(user[field]);
    const follow = req.body?.follow !== false;
    if (follow) current.add(id);
    else current.delete(id);
    const updated = await prisma.user.update({ where: { id: user.id }, data: { [field]: [...current] } });
    res.json({ user: publicUser(updated) });
  }),
);

/**
 * "Download my data": everything we hold about the signed-in user, as one JSON file.
 * Backs the right of access in Uganda's Data Protection and Privacy Act (see the Privacy Policy in packages/client/src/legal.ts).
 */
authRouter.get(
  '/me/export',
  requireAuth,
  ah(async (req, res) => {
    const id = req.user!.id;
    const user = await prisma.user.findUniqueOrThrow({
      where: { id },
      include: {
        favouriteClub: { select: { name: true } },
        fantasyTeams: {
          include: {
            season: { select: { name: true } },
            squad: { include: { player: { select: { firstName: true, lastName: true } } } },
            picks: true,
            transfers: true,
            chips: true,
            scores: true,
            leagues: { include: { league: { select: { name: true, code: true } } } },
          },
        },
        leaguesOwned: { select: { name: true, code: true, type: true, createdAt: true } },
        fanVotes: { include: { player: { select: { firstName: true, lastName: true } }, gameweek: { select: { number: true } } } },
        fanTeamVotes: { include: { gameweek: { select: { number: true } } } },
        notifications: true,
        auditLogs: { select: { action: true, createdAt: true } },
      },
    });
    const { passwordHash: _hash, ...account } = user;
    res.setHeader('Content-Disposition', `attachment; filename="upl-fantasy-my-data-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json({ exportedAt: new Date().toISOString(), note: 'Your password is not included: we only store a one-way hash of it.', account });
  }),
);

/**
 * "Delete my account": removes the user and, through cascades, their fantasy teams, picks, transfers,
 * chips, scores, league memberships, votes, notifications and reset codes. Leagues they own stay for
 * the other members (owner set to null) and security log rows lose the link to them.
 * Staff accounts hold match-data history, so an admin removes those instead.
 */
authRouter.delete(
  '/me',
  requireAuth,
  limiter,
  ah(async (req, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    if (!password || !(await bcrypt.compare(password, user.passwordHash))) throw badRequest('Password is incorrect');
    if (user.role !== 'FANTASY_USER') throw conflict('Staff accounts are linked to match data. Ask an admin to remove this account.', 'STAFF_ACCOUNT');
    await prisma.user.delete({ where: { id: user.id } });
    await audit(null, 'user.delete.self', 'user');
    res.json({ ok: true });
  }),
);

authRouter.post(
  '/change-password',
  requireAuth,
  ah(async (req, res) => {
    const body = parse(changePasswordSchema, req.body);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    if (!(await bcrypt.compare(body.currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(body.newPassword, 10) } });
    await audit(user.id, 'user.password.change', 'user', user.id);
    res.json({ ok: true });
  }),
);

const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

/**
 * Password recovery. No email provider is configured in the prototype, so in development
 * the reset link is returned in the response (and logged). In production it is never returned.
 */
authRouter.post(
  '/forgot-password',
  limiter,
  ah(async (req, res) => {
    const { email } = parse(forgotSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    let devResetUrl: string | undefined;
    if (user) {
      const token = randomBytes(24).toString('hex');
      await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) } });
      devResetUrl = `${config.webOrigin[0]}/reset-password?token=${token}`;
      if (!config.isTest) console.log(`[password reset] ${user.email}: ${devResetUrl}`);
    }
    res.json({ ok: true, message: 'If that email has an account, a reset link has been sent.', ...(config.isProd ? {} : { devResetUrl }) });
  }),
);

authRouter.post(
  '/reset-password',
  limiter,
  ah(async (req, res) => {
    const { token, password } = parse(resetSchema, req.body);
    const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) throw badRequest('This reset link is invalid or has expired');
    await prisma.$transaction([
      prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await bcrypt.hash(password, 10) } }),
      prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    ]);
    await audit(row.userId, 'user.password.reset', 'user', row.userId);
    res.json({ ok: true });
  }),
);
