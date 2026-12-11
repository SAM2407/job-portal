import { Job } from "../models/job.models.js";
import {
    ExternalJobApiError,
    fetchExternalJobs,
    getCachedExternalJobById,
    getExternalJobsStatus,
} from "../services/externalJob.service.js";

// Lightweight per-IP rate limiter for external API calls (60 req/min)
const ipRequestLog = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 60;

const isRateLimited = (ip) => {
    const now = Date.now();
    const record = ipRequestLog.get(ip);
    if (!record || now > record.resetAt) {
        ipRequestLog.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
        return false;
    }
    if (record.count >= MAX_REQUESTS_PER_WINDOW) {
        return true;
    }
    record.count += 1;
    return false;
};

const normalizeInternalJob = (jobDoc) => {
    const job = jobDoc.toObject ? jobDoc.toObject() : jobDoc;
    const loc = job.location || "India";
    const combined = `${job.title || ""} ${job.description || ""} ${loc}`.toLowerCase();
    const workMode = /\bhybrid\b/.test(combined)
        ? "Hybrid"
        : /\b(remote|work from home|wfh)\b/.test(combined)
            ? "Remote"
            : "On-site";

    return {
        ...job,
        isExternal: false,
        source: "Job Portal (Internal)",
        sourceProvider: "internal",
        workMode,
        experienceText:
            job.experienceLevel === 0
                ? "Fresher (0 yrs)"
                : `${job.experienceLevel} yrs`,
        salaryText: job.salary !== undefined && job.salary !== null ? `₹${job.salary} LPA` : "Not disclosed",
        postedAt: job.createdAt,
        applyUrl: null,
    };
};

// role === "recruiter"
export const postJob = async (req, res) => {
    try {
        const { title, description, location, requirements, salary, jobType, experience, position, companyId } = req.body;

        const userId = req.id;

        if (
            !title ||
            !description ||
            !location ||
            !requirements ||
            salary === undefined ||
            salary === "" ||
            !jobType ||
            experience === undefined ||
            experience === "" ||
            Number(experience) < 0 ||
            !position ||
            !companyId
        ) {
            return res.status(400).json({
                message: "Something is missing",
                success: false,
            });
        }

        const job = await Job.create({
            title,
            description,
            location,
            requirements: Array.isArray(requirements)
                ? requirements
                : String(requirements).split(",").map((r) => r.trim()).filter(Boolean),
            salary: Number(salary),
            jobType,
            experienceLevel: Number(experience),
            position: Number(position),
            company: companyId,
            created_by: userId,
        });

        return res.status(201).json({
            message: "New job created",
            job,
            success: true,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: error.message || "Failed to create job",
            success: false,
        });
    }
};

// role === "student" (internal MongoDB jobs with filter support)
export const getAllJobs = async (req, res) => {
    try {
        const keyword = String(req.query.keyword || "").trim();
        const location = String(req.query.location || "").trim();
        const employmentType = String(req.query.employmentType || "").trim().toLowerCase();
        const experienceLevel = String(req.query.experienceLevel || "").trim().toLowerCase();
        const workMode = String(req.query.workMode || "").trim().toLowerCase();
        const salaryRange = String(req.query.salaryRange || "").trim().toLowerCase();

        const andConditions = [];

        if (keyword) {
            const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            andConditions.push({
                $or: [
                    { title: { $regex: escaped, $options: "i" } },
                    { description: { $regex: escaped, $options: "i" } },
                    { location: { $regex: escaped, $options: "i" } },
                ],
            });
        }

        if (location && location.toLowerCase() !== "india") {
            const normalizedLoc = location.toLowerCase() === "bengluru" ? "bengaluru|bangalore" : location.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            andConditions.push({
                location: { $regex: normalizedLoc, $options: "i" },
            });
        }

        if (employmentType && employmentType !== "all") {
            const typeRegexMap = {
                fulltime: "full",
                parttime: "part",
                internship: "intern",
                contract: "contract",
            };
            const pattern = typeRegexMap[employmentType] || employmentType;
            andConditions.push({
                jobType: { $regex: pattern, $options: "i" },
            });
        }

        if (experienceLevel && experienceLevel !== "all") {
            if (experienceLevel === "fresher") {
                andConditions.push({ experienceLevel: { $lte: 0 } });
            } else if (experienceLevel === "0-1") {
                andConditions.push({ experienceLevel: { $gte: 0, $lte: 1 } });
            } else if (experienceLevel === "1-3") {
                andConditions.push({ experienceLevel: { $gte: 1, $lte: 3 } });
            } else if (experienceLevel === "3-5") {
                andConditions.push({ experienceLevel: { $gte: 3, $lte: 5 } });
            } else if (experienceLevel === "5+") {
                andConditions.push({ experienceLevel: { $gte: 5 } });
            }
        }

        if (salaryRange && salaryRange !== "all") {
            if (salaryRange === "0-6") andConditions.push({ salary: { $gte: 0, $lte: 6 } });
            else if (salaryRange === "6-10") andConditions.push({ salary: { $gte: 6, $lte: 10 } });
            else if (salaryRange === "10-20") andConditions.push({ salary: { $gte: 10, $lte: 20 } });
            else if (salaryRange === "20+") andConditions.push({ salary: { $gte: 20 } });
        }

        const query = andConditions.length > 0 ? { $and: andConditions } : {};

        const rawJobs = await Job.find(query)
            .populate({ path: "company" })
            .sort({ createdAt: -1 });

        let normalizedJobs = rawJobs.map(normalizeInternalJob);

        if (workMode && workMode !== "all") {
            normalizedJobs = normalizedJobs.filter((job) => {
                const mode = (job.workMode || "").toLowerCase();
                if (workMode === "remote") return mode === "remote";
                if (workMode === "hybrid") return mode === "hybrid";
                if (workMode === "onsite") return mode === "on-site";
                return true;
            });
        }

        return res.status(200).json({
            message: normalizedJobs.length > 0 ? "Jobs fetched successfully" : "No internal jobs found",
            jobs: normalizedJobs,
            success: true,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: "Failed to fetch internal jobs",
            jobs: [],
            success: false,
        });
    }
};

// External real-world job openings (JSearch / Adzuna)
export const getExternalJobs = async (req, res) => {
    try {
        const clientIp = req.ip || req.headers["x-forwarded-for"] || "unknown";
        if (isRateLimited(clientIp)) {
            return res.status(429).json({
                success: false,
                message: "Too many search requests. Please wait a moment and try again.",
                errorCode: "CLIENT_RATE_LIMITED",
                jobs: [],
            });
        }

        const result = await fetchExternalJobs(req.query);

        return res.status(200).json({
            success: true,
            message: result.jobs.length > 0 ? "External jobs fetched successfully" : "No matching external jobs found",
            jobs: result.jobs,
            provider: result.provider,
            cached: result.cached,
            pagination: result.pagination,
        });
    } catch (error) {
        if (error instanceof ExternalJobApiError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message,
                errorCode: error.code,
                provider: error.provider,
                retryAfterSeconds: error.retryAfterSeconds,
                status: getExternalJobsStatus(),
                jobs: [],
            });
        }

        console.error("External job fetch error:", error);
        return res.status(500).json({
            success: false,
            message: "Unexpected error while fetching external job listings.",
            errorCode: "INTERNAL_ERROR",
            jobs: [],
        });
    }
};

export const getExternalJobById = async (req, res) => {
    try {
        const { id } = req.params;
        const job = getCachedExternalJobById(id);
        if (!job) {
            return res.status(404).json({
                success: false,
                message: "External job details expired or not found. Please select the job from the search results again.",
            });
        }
        return res.status(200).json({
            success: true,
            job,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed to load external job details",
        });
    }
};

// role === "student"
export const getJobById = async (req, res) => {
    try {
        const jobId = req.params.id;

        if (jobId.startsWith("ext_")) {
            const cachedJob = getCachedExternalJobById(jobId);
            if (!cachedJob) {
                return res.status(404).json({
                    message: "External job not found in cache",
                    success: false,
                });
            }
            return res.status(200).json({
                message: "Job found",
                job: cachedJob,
                success: true,
            });
        }

        const job = await Job.findById(jobId)
            .populate({ path: "company" })
            .populate({ path: "applications" });

        if (!job) {
            return res.status(404).json({
                message: "Job not found",
                success: false,
            });
        }

        return res.status(200).json({
            message: "Job found",
            job: normalizeInternalJob(job),
            success: true,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: "Failed to fetch job details",
            success: false,
        });
    }
};

// role === "recruiter"
export const getRecruiterJobs = async (req, res) => {
    try {
        const recruiterId = req.id;
        const jobs = await Job.find({ created_by: recruiterId })
            .populate({ path: "company" })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Jobs found",
            jobs,
            success: true,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: "Failed to fetch recruiter jobs",
            success: false,
        });
    }
};
