/* -------------------------------------------------------------------------
   Theme Routes
   ------------------------------------------------------------------------- */

import { Router } from 'express';
import * as ctrl from '../controllers/themeController.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';

const router = Router();

/* Admin theme endpoints - all require admin auth */
router.use(requireAdmin);

/* Theme CRUD */
router.get('/', ctrl.getTheme);
router.put('/', ctrl.saveDraft);
router.post('/publish', ctrl.publishTheme);
router.post('/preview', ctrl.previewTheme);
router.post('/reset', ctrl.resetTheme);
router.get('/history', ctrl.getThemeHistory);

/* Public theme endpoint (no auth required) */
router.get('/public', ctrl.getPublicTheme);

export default router;