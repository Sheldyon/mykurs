const { User } = require('../db/models');

async function requireNotBlocked(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  if (req.user.role !== 'applicant') return next();

  const me = await User.findByPk(req.user.sub, { attributes: ['user_id', 'blocked_at', 'blocked_reason'] });
  if (me?.blocked_at) {
    return res.status(403).json({
      error: 'You are blocked',
      code: 'BLOCKED',
      reason: me.blocked_reason || null
    });
  }

  return next();
}

module.exports = { requireNotBlocked };

