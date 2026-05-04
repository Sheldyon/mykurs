const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');

const { User, RefreshToken } = require('../../db/models');
const { hashPassword, verifyPassword } = require('../../utils/password');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../../utils/jwt');
const { config } = require('../../config');
const { validate } = require('../../utils/validate');

function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

async function issueTokens(user) {
  const payload = { sub: user.user_id, role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  const expiresAt = new Date(Date.now() + config.jwt.refreshTtlDays * 24 * 60 * 60 * 1000);
  await RefreshToken.create({
    user_id: user.user_id,
    token_hash: sha256(refreshToken),
    expires_at: expiresAt
  });

  return { accessToken, refreshToken };
}

const router = express.Router();

router.post(
  '/register',
  validate(
    z.object({
      body: z
        .object({
        firstName: z
          .string({ required_error: 'Имя обязательно' })
          .trim()
          .min(2, 'Имя должно быть не короче 2 символов')
          .max(100, 'Имя слишком длинное'),
        lastName: z
          .string({ required_error: 'Фамилия обязательна' })
          .trim()
          .min(2, 'Фамилия должна быть не короче 2 символов')
          .max(100, 'Фамилия слишком длинная'),
        middleName: z
          .string({ required_error: 'Отчество обязательно' })
          .trim()
          .min(2, 'Отчество должно быть не короче 2 символов')
          .max(100, 'Отчество слишком длинное'),
        phone: z
          .string({ required_error: 'Номер телефона обязателен' })
          .trim()
          .regex(/^\+375(29|33|17|25|44)\d{7}$/, 'Телефон должен быть в формате +375XXXXXXXXX и с кодом 29/33/17/25/44'),
        email: z
          .string({ required_error: 'Email обязателен' })
          .trim()
          .email('Некорректный email')
          .max(320, 'Email слишком длинный'),
        password: z
          .string({ required_error: 'Пароль обязателен' })
          .min(8, 'Пароль должен быть не короче 8 символов')
          .max(200, 'Пароль слишком длинный')
          .regex(/[a-z]/, 'Пароль должен содержать строчную латинскую букву')
          .regex(/[A-Z]/, 'Пароль должен содержать заглавную латинскую букву')
          .regex(/[0-9]/, 'Пароль должен содержать цифру')
          .regex(/[^A-Za-z0-9]/, 'Пароль должен содержать хотя бы один символ (например . @ !)')
        })
        .refine(
          (b) =>
            [b.firstName, b.lastName, b.middleName, b.phone, b.email, b.password].every((x) => typeof x === 'string' && x.trim().length > 0),
          { message: 'Пожалуйста, заполните все поля.', path: ['form'] }
        )
    })
  ),
  async (req, res) => {
    const { firstName, lastName, middleName, phone, email, password } = req.validated.body;
    const password_hash = await hashPassword(password);

    const fullName = [lastName, firstName, middleName].filter(Boolean).join(' ').trim();

    // Role can't be chosen on registration
    const user = await User.create({
      name: fullName,
      first_name: firstName,
      last_name: lastName,
      middle_name: middleName,
      phone,
      email: email.toLowerCase(),
      password_hash,
      role: 'applicant'
    });
    const tokens = await issueTokens(user);

    return res.status(201).json({
      user: {
        user_id: user.user_id,
        name: user.name,
        first_name: user.first_name,
        last_name: user.last_name,
        middle_name: user.middle_name,
        phone: user.phone,
        avatar_url: user.avatar_url,
        email: user.email,
        role: user.role,
        created_at: user.created_at
      },
      ...tokens
    });
  }
);

router.post(
  '/login',
  validate(
    z.object({
      body: z.object({
        email: z.string().email().max(320),
        password: z.string().min(1).max(200)
      })
    })
  ),
  async (req, res) => {
    const { email, password } = req.validated.body;
    const user = await User.findOne({ where: { email: email.toLowerCase() } });
    if (!user) return res.status(401).json({ error: 'Логин или пароль неверны' });

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Логин или пароль неверны' });

    const tokens = await issueTokens(user);
    return res.json({
      user: {
        user_id: user.user_id,
        name: user.name,
        first_name: user.first_name,
        last_name: user.last_name,
        middle_name: user.middle_name,
        phone: user.phone,
        avatar_url: user.avatar_url,
        email: user.email,
        role: user.role,
        created_at: user.created_at
      },
      ...tokens
    });
  }
);

router.post(
  '/refresh',
  validate(z.object({ body: z.object({ refreshToken: z.string().min(10) }) })),
  async (req, res) => {
    const { refreshToken } = req.validated.body;

    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const tokenHash = sha256(refreshToken);
    const tokenRow = await RefreshToken.findOne({ where: { token_hash: tokenHash } });
    if (!tokenRow) return res.status(401).json({ error: 'Invalid refresh token' });
    if (tokenRow.revoked_at) return res.status(401).json({ error: 'Refresh token revoked' });
    if (new Date(tokenRow.expires_at).getTime() < Date.now()) return res.status(401).json({ error: 'Refresh token expired' });

    const user = await User.findByPk(payload.sub);
    if (!user) return res.status(401).json({ error: 'Invalid refresh token' });

    // rotate: revoke old, issue new
    tokenRow.revoked_at = new Date();
    await tokenRow.save();

    const tokens = await issueTokens(user);
    return res.json(tokens);
  }
);

router.post(
  '/logout',
  validate(z.object({ body: z.object({ refreshToken: z.string().min(10) }) })),
  async (req, res) => {
    const { refreshToken } = req.validated.body;
    const tokenHash = sha256(refreshToken);
    await RefreshToken.update({ revoked_at: new Date() }, { where: { token_hash: tokenHash, revoked_at: null } });
    return res.json({ ok: true });
  }
);

module.exports = { authRouter: router };

