import { Router } from 'express';
import {
  getForecast,
  getHealth,
  getWorkload,
  getFlow,
  getGraph,
  getStandup,
  getRetro,
  getTimeTravel,
} from '../controllers/insightController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);
router.get('/forecast', getForecast);
router.get('/health', getHealth);
router.get('/workload', getWorkload);
router.get('/flow', getFlow);
router.get('/graph', getGraph);
router.get('/standup', getStandup);
router.get('/retro', getRetro);
router.get('/timetravel', getTimeTravel);

export default router;
