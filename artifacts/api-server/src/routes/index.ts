import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import approvalsRouter from "./approvals";
import tendersRouter from "./tenders";
import bidsRouter from "./bids";
import reviewsRouter from "./reviews";
import reportsRouter from "./reports";
import closuresRouter from "./closures";
import auditRouter from "./audit";
import dashboardRouter from "./dashboard";
import authRouter from "./auth";
import masterDataRouter from "./master-data";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(masterDataRouter);
router.use(settingsRouter);
router.use(projectsRouter);
router.use(approvalsRouter);
router.use(tendersRouter);
router.use(bidsRouter);
router.use(reviewsRouter);
router.use(reportsRouter);
router.use(closuresRouter);
router.use(auditRouter);
router.use(dashboardRouter);

export default router;
