import sanitizeHtml from 'sanitize-html';

const sanitizeOptions = {
  allowedTags: ['b', 'i', 'em', 'strong', 'p', 'br', 'ul', 'ol', 'li'],
  allowedAttributes: {},
  disallowedTagsMode: 'discard',
};

export function sanitizeFields(fields) {
  return (req, _res, next) => {
    for (const field of fields) {
      if (req.body?.[field] && typeof req.body[field] === 'string') {
        req.body[field] = sanitizeHtml(req.body[field], sanitizeOptions);
      }
    }
    next();
  };
}