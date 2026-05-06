const express = require('express');
const multer = require('multer');
const { z } = require('zod');
const { Op } = require('sequelize');

const { User } = require('../../db/models');
const { requireAuth, requireRole } = require('../../middlewares/auth');
const { validate } = require('../../utils/validate');
const { hashPassword, verifyPassword } = require('../../utils/password');
const { makeObjectKey, putBuffer, publicFileUrl } = require('../../storage/minio');

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

function recomputeCtTotalScore(user) {
  const s1 = typeof user.ct_score_1 === 'number' ? user.ct_score_1 : null;
  const s2 = typeof user.ct_score_2 === 'number' ? user.ct_score_2 : null;
  const s3 = typeof user.ct_score_3 === 'number' ? user.ct_score_3 : null;
  const g = user.gpa === null || typeof user.gpa === 'undefined' ? null : Number(user.gpa);
  if (s1 === null || s2 === null || s3 === null || g === null || Number.isNaN(g)) {
    user.ct_total_score = null;
    return;
  }
  user.ct_total_score = Math.round((s1 + s2 + s3 + g) * 100) / 100;
}

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findByPk(req.user.sub, {
    attributes: [
      'user_id',
      'name',
      'first_name',
      'last_name',
      'middle_name',
      'phone',
      'position',
      'courses',
      'avatar_url',
      'email',
      'role',
      'blocked_at',
      'blocked_reason',
      'blocked_by',
      'ct_subject_1',
      'ct_subject_2',
      'ct_subject_3',
      'ct_score_1',
      'ct_score_2',
      'ct_score_3',
      'ct_total_score',
      'gpa',
      'created_at'
    ]
  });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({ user });
});

// Applicants should be able to browse instructors directory.
router.get(
  '/instructors',
  requireAuth,
  requireRole('applicant', 'instructor'),
  validate(
    z.object({
      query: z.object({
        q: z.string().trim().min(1).max(200).optional()
      })
    })
  ),
  async (req, res) => {
    const q = req.validated.query.q?.trim() || '';
    const where = { role: 'instructor' };
    if (q) {
      where[Op.or] = [{ name: { [Op.iLike]: `%${q}%` } }, { email: { [Op.iLike]: `%${q}%` } }];
    }

    const instructors = await User.findAll({
      where,
      attributes: ['user_id', 'name', 'email', 'role', 'position', 'courses', 'avatar_url', 'created_at'],
      order: [['created_at', 'DESC']],
      limit: 50
    });
    return res.json({ instructors });
  }
);

router.get(
  '/',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      query: z.object({
        email: z.string().email().max(320).optional(),
        name: z.string().min(1).max(200).optional()
      })
    })
  ),
  async (req, res) => {
    const email = req.validated.query.email?.toLowerCase();
    const name = req.validated.query.name?.trim();

    if (!email && !name) return res.json({ users: [] });

    if (email) {
      const user = await User.findOne({ where: { email }, attributes: ['user_id', 'name', 'email', 'role', 'created_at'] });
      return res.json({ users: user ? [user] : [] });
    }

    const users = await User.findAll({
      where: { name: { [Op.iLike]: `%${name}%` } },
      attributes: ['user_id', 'name', 'email', 'role', 'created_at'],
      order: [['created_at', 'DESC']],
      limit: 20
    });
    return res.json({ users });
  }
);

// Public-ish search for starting chats (by name), limited to own needs.
router.get(
  '/search',
  requireAuth,
  validate(
    z.object({
      query: z.object({
        q: z.string().min(1).max(200),
        role: z.enum(['applicant', 'instructor'])
      })
    })
  ),
  async (req, res) => {
    const q = req.validated.query.q.trim();
    const role = req.validated.query.role;

    // applicant can only search instructors; instructor can only search applicants
    const allowed =
      (req.user.role === 'applicant' && role === 'instructor') || (req.user.role === 'instructor' && role === 'applicant');
    if (!allowed) return res.status(403).json({ error: 'Forbidden' });

    const users = await User.findAll({
      where: {
        role,
        [Op.or]: [{ name: { [Op.iLike]: `%${q}%` } }, { email: { [Op.iLike]: `%${q}%` } }]
      },
      attributes: ['user_id', 'name', 'email', 'role', 'created_at'],
      order: [['created_at', 'DESC']],
      limit: 20
    });

    return res.json({ users });
  }
);

// View a profile. Applicants can view instructors; instructors can view applicants.
router.get(
  '/:userId',
  requireAuth,
  validate(z.object({ params: z.object({ userId: z.string().uuid() }) })),
  async (req, res) => {
    const { userId } = req.validated.params;
    const target = await User.findByPk(userId, {
      attributes: [
        'user_id',
        'name',
        'first_name',
        'last_name',
        'middle_name',
        'phone',
        'position',
        'courses',
        'avatar_url',
        'email',
        'role',
        'blocked_at',
        'blocked_reason',
        'blocked_by',
        'ct_subject_1',
        'ct_subject_2',
        'ct_subject_3',
        'ct_score_1',
        'ct_score_2',
        'ct_score_3',
        'ct_total_score',
        'gpa',
        'created_at'
      ]
    });
    if (!target) return res.status(404).json({ error: 'User not found' });

    if (req.user.role === 'applicant' && target.role !== 'instructor') return res.status(403).json({ error: 'Forbidden' });
    if (req.user.role === 'instructor' && target.role !== 'applicant' && target.user_id !== req.user.sub)
      return res.status(403).json({ error: 'Forbidden' });

    return res.json({ user: target });
  }
);

router.post(
  '/me/ct',
  requireAuth,
  validate(
    z.object({
      body: z.object({
        subject1: z.string().trim().min(1).max(100),
        subject2: z.string().trim().min(1).max(100),
        subject3: z.string().trim().min(1).max(100),
        score1: z.coerce.number().int().min(0).max(100),
        score2: z.coerce.number().int().min(0).max(100),
        score3: z.coerce.number().int().min(0).max(100),
        gpa: z.coerce.number().min(0).max(100)
      })
    })
  ),
  async (req, res) => {
    const user = await User.findByPk(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.role !== 'applicant') return res.status(403).json({ error: 'Only applicants can set CT scores' });

    const alreadySet =
      user.ct_subject_1 ||
      user.ct_subject_2 ||
      user.ct_subject_3 ||
      user.ct_score_1 !== null ||
      user.ct_score_2 !== null ||
      user.ct_score_3 !== null ||
      user.gpa !== null;
    if (alreadySet) return res.status(400).json({ error: 'CT scores are already set and cannot be changed' });

    const { subject1, subject2, subject3, score1, score2, score3, gpa } = req.validated.body;
    const subjects = [subject1, subject2, subject3].map((s) => s.trim());
    const uniq = new Set(subjects.map((s) => s.toLowerCase()));
    if (uniq.size !== 3) return res.status(400).json({ error: 'Subjects must be different' });

    user.ct_subject_1 = subjects[0];
    user.ct_subject_2 = subjects[1];
    user.ct_subject_3 = subjects[2];
    user.ct_score_1 = score1;
    user.ct_score_2 = score2;
    user.ct_score_3 = score3;
    user.gpa = String(gpa);
    recomputeCtTotalScore(user);
    await user.save();

    return res.status(201).json({
      user: {
        user_id: user.user_id,
        ct_subject_1: user.ct_subject_1,
        ct_subject_2: user.ct_subject_2,
        ct_subject_3: user.ct_subject_3,
        ct_score_1: user.ct_score_1,
        ct_score_2: user.ct_score_2,
        ct_score_3: user.ct_score_3,
        ct_total_score: user.ct_total_score,
        gpa: user.gpa
      }
    });
  }
);

router.post(
  '/:userId/block',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      params: z.object({ userId: z.string().uuid() }),
      body: z.object({ reason: z.string().trim().min(1).max(500) })
    })
  ),
  async (req, res) => {
    const { userId } = req.validated.params;
    const { reason } = req.validated.body;

    const target = await User.findByPk(userId);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.role !== 'applicant') return res.status(400).json({ error: 'Only applicants can be blocked' });

    target.blocked_at = new Date();
    target.blocked_reason = reason;
    target.blocked_by = req.user.sub;
    await target.save();

    return res.status(200).json({
      user: {
        user_id: target.user_id,
        name: target.name,
        email: target.email,
        role: target.role,
        blocked_at: target.blocked_at,
        blocked_reason: target.blocked_reason,
        blocked_by: target.blocked_by
      }
    });
  }
);

router.post(
  '/:userId/unblock',
  requireAuth,
  requireRole('instructor'),
  validate(z.object({ params: z.object({ userId: z.string().uuid() }) })),
  async (req, res) => {
    const { userId } = req.validated.params;
    const target = await User.findByPk(userId);
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.role !== 'applicant') return res.status(400).json({ error: 'Only applicants can be unblocked' });

    target.blocked_at = null;
    target.blocked_reason = null;
    target.blocked_by = null;
    await target.save();

    return res.status(200).json({
      user: {
        user_id: target.user_id,
        name: target.name,
        email: target.email,
        role: target.role,
        blocked_at: target.blocked_at,
        blocked_reason: target.blocked_reason,
        blocked_by: target.blocked_by
      }
    });
  }
);

router.patch(
  '/:userId/role',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      params: z.object({ userId: z.string().uuid() }),
      body: z.object({
        role: z.enum(['applicant', 'instructor'])
      })
    })
  ),
  async (req, res) => {
    const { userId } = req.validated.params;
    const { role } = req.validated.body;

    if (userId === req.user.sub) return res.status(400).json({ error: 'You cannot change your own role' });

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    user.role = role;
    await user.save();

    return res.json({ user: { user_id: user.user_id, name: user.name, email: user.email, role: user.role, created_at: user.created_at } });
  }
);

router.patch(
  '/me',
  requireAuth,
  validate(
    z.object({
      body: z
        .object({
          firstName: z.string().trim().min(2).max(100).optional(),
          lastName: z.string().trim().min(2).max(100).optional(),
          middleName: z.string().trim().min(2).max(100).optional(),
          phone: z
            .string()
            .trim()
            .regex(/^\+375(29|33|17|25|44)\d{7}$/, 'Телефон должен быть в формате +375XXXXXXXXX и с кодом 29/33/17/25/44')
            .optional(),
          position: z.string().trim().min(1).max(150).optional().nullable(),
          courses: z.string().trim().min(1).max(5000).optional().nullable(),
          gpa: z.coerce.number().min(0).max(100).optional().nullable()
        })
        .refine((b) => {
          const keys = ['firstName', 'lastName', 'middleName', 'phone', 'position', 'courses', 'gpa'];
          const present = keys.filter((k) => typeof b[k] !== 'undefined');
          return present.length === 1;
        }, { message: 'Можно изменить только одно поле за раз', path: ['form'] })
    })
  ),
  async (req, res) => {
    const user = await User.findByPk(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { firstName, lastName, middleName, phone, position, courses, gpa } = req.validated.body;
    if (typeof firstName === 'string') user.first_name = firstName;
    if (typeof lastName === 'string') user.last_name = lastName;
    if (typeof middleName === 'string') user.middle_name = middleName;
    if (typeof phone === 'string') user.phone = phone;

    // Instructor profile extras (allowed for everyone but only relevant for instructors)
    if (position === null) user.position = null;
    if (typeof position === 'string') user.position = position;
    if (courses === null) user.courses = null;
    if (typeof courses === 'string') user.courses = courses;

    if (typeof gpa !== 'undefined') {
      // Applicants can only set GPA together with CT and only once.
      if (user.role === 'applicant') return res.status(400).json({ error: 'Applicants must set GPA together with CT results' });
      if (gpa === null) user.gpa = null;
      if (typeof gpa === 'number') user.gpa = String(gpa);
      recomputeCtTotalScore(user);
    }

    // keep denormalized full name in `name` for search/UI
    const fullName = [user.last_name, user.first_name, user.middle_name].filter(Boolean).join(' ').trim();
    if (fullName) user.name = fullName;
    await user.save();

    return res.json({
      user: {
        user_id: user.user_id,
        name: user.name,
        first_name: user.first_name,
        last_name: user.last_name,
        middle_name: user.middle_name,
        phone: user.phone,
        position: user.position,
        courses: user.courses,
        avatar_url: user.avatar_url,
        email: user.email,
        role: user.role,
        ct_subject_1: user.ct_subject_1,
        ct_subject_2: user.ct_subject_2,
        ct_subject_3: user.ct_subject_3,
        ct_score_1: user.ct_score_1,
        ct_score_2: user.ct_score_2,
        ct_score_3: user.ct_score_3,
        ct_total_score: user.ct_total_score,
        gpa: user.gpa,
        created_at: user.created_at
      }
    });
  }
);

router.post(
  '/me/avatar',
  requireAuth,
  upload.single('avatar'),
  async (req, res) => {
    function normalizeOriginalName(rawName) {
      const s = String(rawName || '').trim();
      if (!s) return '';
      try {
        const utf8 = Buffer.from(s, 'latin1').toString('utf8');
        const looksGarbled = /[ÐÑ]/.test(s);
        const utf8HasReplacement = /\uFFFD/.test(utf8);
        if (looksGarbled && !utf8HasReplacement) return utf8;
        return s;
      } catch {
        return s;
      }
    }

    const file = req.file;
    if (!file) return res.status(400).json({ error: 'avatar is required' });
    if (!String(file.mimetype || '').startsWith('image/')) return res.status(400).json({ error: 'Avatar must be an image' });

    const user = await User.findByPk(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const originalName = normalizeOriginalName(file.originalname) || 'avatar';
    const key = makeObjectKey({ prefix: 'avatars', originalName });
    await putBuffer({ key, buffer: file.buffer, contentType: file.mimetype });
    user.avatar_url = publicFileUrl(key);
    await user.save();

    return res.status(201).json({ avatarUrl: user.avatar_url });
  }
);

router.post(
  '/me/change-password',
  requireAuth,
  validate(
    z.object({
      body: z.object({
        currentPassword: z.string().min(1).max(200),
        newPassword: z
          .string()
          .min(8, 'Пароль должен быть не короче 8 символов')
          .max(200, 'Пароль слишком длинный')
          .regex(/[a-z]/, 'Пароль должен содержать строчную латинскую букву')
          .regex(/[A-Z]/, 'Пароль должен содержать заглавную латинскую букву')
          .regex(/[0-9]/, 'Пароль должен содержать цифру')
          .regex(/[^A-Za-z0-9]/, 'Пароль должен содержать хотя бы один символ (например . @ !)')
      })
    })
  ),
  async (req, res) => {
    const { currentPassword, newPassword } = req.validated.body;
    const user = await User.findByPk(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const ok = await verifyPassword(currentPassword, user.password_hash);
    if (!ok) return res.status(400).json({ error: 'Текущий пароль неверный' });

    const sameAsCurrent = await verifyPassword(newPassword, user.password_hash);
    if (sameAsCurrent) return res.status(400).json({ error: 'Новый пароль не должен совпадать с текущим' });

    user.password_hash = await hashPassword(newPassword);
    await user.save();
    return res.json({ ok: true });
  }
);

router.patch(
  '/me/profile',
  requireAuth,
  validate(
    z.object({
      body: z.object({
        firstName: z.string().trim().min(2).max(100),
        lastName: z.string().trim().min(2).max(100),
        middleName: z.string().trim().min(2).max(100),
        phone: z.string().trim().regex(/^\+375(29|33|17|25|44)\d{7}$/, 'Телефон должен быть в формате +375XXXXXXXXX и с кодом 29/33/17/25/44')
      })
    })
  ),
  async (req, res) => {
    const user = await User.findByPk(req.user.sub);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { firstName, lastName, middleName, phone } = req.validated.body;
    user.first_name = firstName;
    user.last_name = lastName;
    user.middle_name = middleName;
    user.phone = phone;

    const fullName = [user.last_name, user.first_name, user.middle_name].filter(Boolean).join(' ').trim();
    if (fullName) user.name = fullName;
    await user.save();

    return res.json({
      user: {
        user_id: user.user_id,
        name: user.name,
        first_name: user.first_name,
        last_name: user.last_name,
        middle_name: user.middle_name,
        phone: user.phone,
        position: user.position,
        courses: user.courses,
        avatar_url: user.avatar_url,
        email: user.email,
        role: user.role,
        ct_subject_1: user.ct_subject_1,
        ct_subject_2: user.ct_subject_2,
        ct_subject_3: user.ct_subject_3,
        ct_score_1: user.ct_score_1,
        ct_score_2: user.ct_score_2,
        ct_score_3: user.ct_score_3,
        ct_total_score: user.ct_total_score,
        gpa: user.gpa,
        created_at: user.created_at
      }
    });
  }
);

module.exports = { usersRouter: router };

