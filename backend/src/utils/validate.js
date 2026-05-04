function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params
    });

    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const path = issue.path?.length ? issue.path.join('.') : 'form';
        fields[path] = fields[path] || [];
        fields[path].push(issue.message);
      }
      return res.status(400).json({ error: 'Ошибка валидации', fields });
    }

    req.validated = result.data;
    return next();
  };
}

module.exports = { validate };

