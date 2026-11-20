import { Router } from 'express';
import {
  getSprints,
  createSprint,
  updateSprint,
  startSprint,
  completeSprint,
  deleteSprint,
} from '../controllers/sprintController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.route('/').get(getSprints).post(createSprint);
router.route('/:id').put(updateSprint).delete(deleteSprint);
router.post('/:id/start', startSprint);
router.post('/:id/complete', completeSprint);

export default router;
