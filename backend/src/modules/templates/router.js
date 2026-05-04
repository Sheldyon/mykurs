const express = require('express');
const { z } = require('zod');
const { Op } = require('sequelize');

const { Template } = require('../../db/models');
const { requireAuth, requireRole } = require('../../middlewares/auth');
const { validate } = require('../../utils/validate');

const router = express.Router();

router.get(
  '/templates',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      query: z.object({
        q: z.string().max(100).optional()
      })
    })
  ),
  async (req, res) => {
    const q = req.validated.query.q?.trim();
    const where = {};

    const whereWithSearch = q
      ? {
          ...where,
          [Op.or]: [
            { title: { [Op.iLike]: `%${q}%` } },
            { content: { [Op.iLike]: `%${q}%` } },
            { keywords: { [Op.contains]: [q] } }
          ]
        }
      : where;

    const templates = await Template.findAll({ where: whereWithSearch, order: [['updated_at', 'DESC']] });
    return res.json({ templates });
  }
);

router.post(
  '/templates',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      body: z.object({
        title: z.string().min(1).max(200),
        content: z.string().min(1).max(10000),
        keywords: z.array(z.string().min(1).max(50)).max(50).optional()
      })
    })
  ),
  async (req, res) => {
    const { title, content, keywords } = req.validated.body;
    const template = await Template.create({
      assistant_id: req.user.sub,
      title,
      content,
      keywords: keywords ?? []
    });
    return res.status(201).json({ template });
  }
);

router.patch(
  '/templates/:templateId',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      params: z.object({ templateId: z.string().uuid() }),
      body: z.object({
        title: z.string().min(1).max(200).optional(),
        content: z.string().min(1).max(10000).optional(),
        keywords: z.array(z.string().min(1).max(50)).max(50).optional()
      })
    })
  ),
  async (req, res) => {
    const { templateId } = req.validated.params;
    const template = await Template.findByPk(templateId);
    if (!template) return res.status(404).json({ error: 'Template not found' });

    const { title, content, keywords } = req.validated.body;
    if (typeof title === 'string') template.title = title;
    if (typeof content === 'string') template.content = content;
    if (Array.isArray(keywords)) template.keywords = keywords;
    await template.save();

    return res.json({ template });
  }
);

router.delete(
  '/templates/:templateId',
  requireAuth,
  requireRole('instructor'),
  validate(z.object({ params: z.object({ templateId: z.string().uuid() }) })),
  async (req, res) => {
    const { templateId } = req.validated.params;
    const template = await Template.findByPk(templateId);
    if (!template) return res.status(404).json({ error: 'Template not found' });
    await template.destroy();
    return res.json({ ok: true });
  }
);

module.exports = { templatesRouter: router };

