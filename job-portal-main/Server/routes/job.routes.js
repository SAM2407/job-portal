import express from 'express';
import {
    getAllJobs,
    getExternalJobById,
    getExternalJobs,
    getJobById,
    getRecruiterJobs,
    postJob,
} from '../controllers/job.controllers.js';
import authUser from '../middlewares/authUser.js';

const jobRouter = express.Router();

jobRouter.post("/post", authUser, postJob);
jobRouter.get("/get", getAllJobs);
jobRouter.get("/external", getExternalJobs);
jobRouter.get("/external/:id", getExternalJobById);
jobRouter.get("/get-recruiter-job", authUser, getRecruiterJobs);
jobRouter.get("/get/:id", getJobById);

export default jobRouter;
