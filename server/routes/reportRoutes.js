import { Router } from 'express';
import { getBurndown, getVelocity } from '../controllers/reportController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/velocity', getVelocity);
router.get('/burndown', getBurndown);

export default router;
