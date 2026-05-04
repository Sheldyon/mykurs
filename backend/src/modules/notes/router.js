const express = require('express');
const { z } = require('zod');

const { UserNote, User } = require('../../db/models');
const { requireAuth, requireRole } = require('../../middlewares/auth');
const { validate } = require('../../utils/validate');

const router = express.Router();

router.get(
  '/users/:userId/notes',
  requireAuth,
  requireRole('instructor'),
  validate(z.object({ params: z.object({ userId: z.string().uuid() }) })),
  async (req, res) => {
    const { userId } = req.validated.params;
    const notes = await UserNote.findAll({
      // Notes are visible to all instructors (not applicants).
      where: { user_id: userId },
      include: [
        { model: User, as: 'created_by', attributes: ['user_id', 'name', 'avatar_url'] },
        { model: User, as: 'updated_by_user', attributes: ['user_id', 'name', 'avatar_url'] }
      ],
      order: [['updated_at', 'DESC']]
    });
    return res.json({ notes });
  }
);

router.post(
  '/users/:userId/notes',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      params: z.object({ userId: z.string().uuid() }),
      body: z.object({ noteText: z.string().min(1).max(10000) })
    })
  ),
  async (req, res) => {
    const { userId } = req.validated.params;
    const { noteText } = req.validated.body;

    const note = await UserNote.create({
      user_id: userId,
      assistant_id: req.user.sub,
      updated_by: req.user.sub,
      note_text: noteText
    });

    return res.status(201).json({ note });
  }
);

router.patch(
  '/notes/:noteId',
  requireAuth,
  requireRole('instructor'),
  validate(
    z.object({
      params: z.object({ noteId: z.string().uuid() }),
      body: z.object({ noteText: z.string().min(1).max(10000) })
    })
  ),
  async (req, res) => {
    const { noteId } = req.validated.params;
    const { noteText } = req.validated.body;

    const note = await UserNote.findByPk(noteId);
    if (!note) return res.status(404).json({ error: 'Note not found' });
    if (note.assistant_id !== req.user.sub) return res.status(403).json({ error: 'Forbidden' });

    note.note_text = noteText;
    note.updated_by = req.user.sub;
    await note.save();
    return res.json({ note });
  }
);

router.delete(
  '/notes/:noteId',
  requireAuth,
  requireRole('instructor'),
  validate(z.object({ params: z.object({ noteId: z.string().uuid() }) })),
  async (req, res) => {
    const { noteId } = req.validated.params;
    const note = await UserNote.findByPk(noteId);
    if (!note) return res.status(404).json({ error: 'Note not found' });
    if (note.assistant_id !== req.user.sub) return res.status(403).json({ error: 'Forbidden' });

    await note.destroy();
    return res.json({ ok: true });
  }
);

module.exports = { notesRouter: router };

