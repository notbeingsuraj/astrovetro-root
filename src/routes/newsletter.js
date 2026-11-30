import express from 'express';
import {
  subscribe,
  unsubscribe,
  listSubscribers,
  deleteSubscriber,
} from '../controllers/newsletterController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { newsletterSchema } from '../validation/schemas.js';

const router = express.Router();

router.post('/subscribe', validate(newsletterSchema), subscribe);
router.get('/unsubscribe/:email', unsubscribe);

router.use(requireAuth, requireAdmin);
router.get('/', listSubscribers);
router.delete('/:id', deleteSubscriber);

export default router;