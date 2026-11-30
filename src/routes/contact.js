import express from 'express';
import {
  createMessage,
  listMessages,
  markMessageRead,
  deleteMessage,
} from '../controllers/contactController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { contactSchema } from '../validation/schemas.js';

const router = express.Router();

router.post('/', validate(contactSchema), createMessage);

router.use(requireAuth, requireAdmin);
router.get('/', listMessages);
router.patch('/:id/read', markMessageRead);
router.delete('/:id', deleteMessage);

export default router;