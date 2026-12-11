import crypto from "crypto";

const DEFAULT_TIMEOUT_MS = Number(process.env.EXTERNAL_API_TIMEOUT_MS) || 10000;
const CACHE_TTL_MS = (Number(process.env.EXTERNAL_JOB_CACHE_TTL_MINUTES) || 10) * 60 * 1000;
const MAX_CACHE_ENTRIES = 150;

// In-memory TTL cache for search responses and individual job lookups
const searchCache = new Map();
const jobByIdCache = new Map();
const providerCooldowns = new Map();

export class ExternalJobApiError extends Error {
    constructor(message, { statusCode = 502, code = "EXTERNAL_API_ERROR", provider = null, retryAfterSeconds = null } = {}) {
        super(message);
        this.name = "ExternalJobApiError";
        this.statusCode = statusCode;
        this.code = code;
        this.provider = provider;
        this.retryAfterSeconds = retryAfterSeconds;
    }
}

const LOCATION_ALIASES = {
    bengluru: "Bengaluru",
    bangalore: "Bengaluru",
    "delhi ncr": "Delhi NCR",
    ncr: "Delhi NCR",
};

const normalizeLocationText = (location = "") => {
    const trimmed = String(location || "").trim();
    if (!trimmed) return "";
    const lower = trimmed.toLowerCase();
    return LOCATION_ALIASES[lower] || trimmed;
};

const stripHtml = (text = "") => {
    return String(text || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, " ")
        .trim();
};

const extractWorkMode = (isRemote, title = "", description = "", location = "") => {
    if (isRemote === true) return "Remote";
    const haystack = `${title} ${description} ${location}`.toLowerCase();
    if (/\bhybrid\b/.test(haystack)) return "Hybrid";
    if (/\b(remote|work from home|wfh|worldwide|anywhere)\b/.test(haystack)) return "Remote";
    return "On-site";
};

const normalizeJobType = (rawType = "", title = "", description = "") => {
    const combined = `${rawType} ${title}`.toLowerCase();
    if (combined.includes("intern")) return "Internship";
    if (combined.includes("part")) return "Part-time";
    if (combined.includes("contract") || combined.includes("freelance")) return "Contract";
    if (combined.includes("full") || combined.includes("permanent")) return "Full-time";
    const descLower = String(description || "").toLowerCase();
    if (/\binternship\b/.test(descLower)) return "Internship";
    return "Full-time";
};

const extractExperienceText = (requiredExp = null, title = "", description = "", seniorityArr = []) => {
    if (requiredExp && typeof requiredExp === "object") {
        if (requiredExp.no_experience_required) return "Fresher (0 yrs)";
        if (typeof requiredExp.required_experience_in_months === "number" && requiredExp.required_experience_in_months > 0) {
            const years = Math.round((requiredExp.required_experience_in_months / 12) * 10) / 10;
            return years < 1 ? `${requiredExp.required_experience_in_months} months` : `${years}+ yrs`;
        }
    }

    const haystack = `${title} ${description}`;
    if (/\b(fresher|freshers|entry[\s-]?level|trainee|graduate)\b/i.test(haystack)) {
        return "Fresher / Entry Level";
    }
    const rangeMatch = haystack.match(/(\d{1,2})\s*[-to]+\s*(\d{1,2})\s*(?:\+?\s*)?(?:years|yrs)/i);
    if (rangeMatch) {
        return `${rangeMatch[1]}-${rangeMatch[2]} yrs`;
    }
    const singleMatch = haystack.match(/(\d{1,2})\s*\+?\s*(?:years|yrs)\s*(?:of\s*)?(?:exp|experience)?/i);
    if (singleMatch) {
        return `${singleMatch[1]}+ yrs`;
    }

    if (Array.isArray(seniorityArr) && seniorityArr.length > 0) {
        const joined = seniorityArr.join(" ").toLowerCase();
        if (joined.includes("entry") || joined.includes("junior") || joined.includes("intern")) {
            return "Fresher / 0-2 yrs";
        }
        if (joined.includes("mid")) return "2-4 yrs";
        if (joined.includes("senior") || joined.includes("lead") || joined.includes("executive")) return "4+ yrs";
    }

    if (/\b(senior|sr\.|lead|principal|staff)\b/i.test(title)) {
        return "3+ yrs";
    }
    if (/\b(junior|jr\.|intern|internship|associate)\b/i.test(title)) {
        return "0-2 yrs";
    }
    return "Not specified";
};

const parseMinExperienceYears = (experienceText = "") => {
    const lower = String(experienceText).toLowerCase();
    if (lower.includes("fresher")) return 0;
    const match = lower.match(/(\d+(?:\.\d+)?)/);
    return match ? Number(match[1]) : null;
};

const formatInrToLpa = (amount) => {
    if (!amount || Number.isNaN(Number(amount))) return null;
    const num = Number(amount);
    if (num >= 100000) {
        return Math.round((num / 100000) * 10) / 10;
    }
    return null;
};

const formatSalaryInfo = ({ minSalary, maxSalary, currency = "INR", period = "YEAR", rawText = "" }) => {
    const min = minSalary ? Number(minSalary) : null;
    const max = maxSalary ? Number(maxSalary) : null;

    if (!min && !max) {
        if (rawText && String(rawText).trim()) {
            return { salaryText: String(rawText).trim(), salaryLpa: null };
        }
        return { salaryText: "Not disclosed", salaryLpa: null };
    }

    const curr = (currency || "INR").toUpperCase();
    const per = (period || "YEAR").toUpperCase();

    if (curr === "INR" && (per === "YEAR" || per === "ANNUM" || per === "ANNUAL")) {
        const minLpa = formatInrToLpa(min);
        const maxLpa = formatInrToLpa(max);
        if (minLpa && maxLpa && minLpa !== maxLpa) {
            return { salaryText: `₹${minLpa} - ${maxLpa} LPA`, salaryLpa: (minLpa + maxLpa) / 2 };
        }
        if (minLpa || maxLpa) {
            const val = minLpa || maxLpa;
            return { salaryText: `₹${val} LPA`, salaryLpa: val };
        }
    }

    const symbol = curr === "INR" ? "₹" : curr === "USD" ? "$" : `${curr} `;
    const suffix = per === "MONTH" ? "/mo" : per === "HOUR" ? "/hr" : "/yr";
    const fmt = (v) => Number(v).toLocaleString("en-IN");

    if (min && max && min !== max) {
        return { salaryText: `${symbol}${fmt(min)} - ${symbol}${fmt(max)}${suffix}`, salaryLpa: null };
    }
    const single = min || max;
    return { salaryText: `${symbol}${fmt(single)}${suffix}`, salaryLpa: null };
};

const makeStableExternalId = (provider, rawId, fallbackSeed) => {
    const base = rawId ? String(rawId) : crypto.createHash("sha1").update(fallbackSeed).digest("hex").slice(0, 16);
    const safeBase = base.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
    return `ext_${provider}_${safeBase}`;
};

const setCache = (key, value) => {
    if (searchCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = searchCache.keys().next().value;
        searchCache.delete(oldestKey);
    }
    searchCache.set(key, {
        value,
        expiresAt: Date.now() + CACHE_TTL_MS,
    });
};

const getCache = (key) => {
    const entry = searchCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        searchCache.delete(key);
        return null;
    }
    return entry.value;
};

const cacheNormalizedJobs = (jobs) => {
    for (const job of jobs) {
        if (jobByIdCache.size >= 500) {
            const oldestKey = jobByIdCache.keys().next().value;
            jobByIdCache.delete(oldestKey);
        }
        jobByIdCache.set(job._id, {
            value: job,
            expiresAt: Date.now() + CACHE_TTL_MS * 3,
        });
    }
};

export const getCachedExternalJobById = (id) => {
    const entry = jobByIdCache.get(id);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
        jobByIdCache.delete(id);
        return null;
    }
    return entry.value;
};

const fetchWithTimeout = async (url, options = {}, provider = "external") => {
    const cooldownUntil = providerCooldowns.get(provider);
    if (cooldownUntil && Date.now() < cooldownUntil) {
        const retryAfterSeconds = Math.ceil((cooldownUntil - Date.now()) / 1000);
        throw new ExternalJobApiError(
            `${provider} API rate limit reached. Please try again in ${retryAfterSeconds}s.`,
            { statusCode: 429, code: "RATE_LIMITED", provider, retryAfterSeconds }
        );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
        });

        if (response.status === 429) {
            const retryAfterHeader = Number(response.headers.get("retry-after"));
            const cooldownSeconds = Number.isFinite(retryAfterHeader) && retryAfterHeader > 0 ? retryAfterHeader : 60;
            providerCooldowns.set(provider, Date.now() + cooldownSeconds * 1000);
            throw new ExternalJobApiError(
                `${provider} API rate limit exceeded. Please try again shortly.`,
                { statusCode: 429, code: "RATE_LIMITED", provider, retryAfterSeconds: cooldownSeconds }
            );
        }

        if (response.status === 401 || response.status === 403) {
            throw new ExternalJobApiError(
                `Authentication failed for ${provider} API. Please verify your API credentials in Server/.env.`,
                { statusCode: 502, code: "AUTH_ERROR", provider }
            );
        }

        if (!response.ok) {
            const errText = await response.text().catch(() => "");
            throw new ExternalJobApiError(
                `${provider} API responded with status ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ""}`,
                { statusCode: 502, code: "UPSTREAM_ERROR", provider }
            );
        }

        return await response.json();
    } catch (error) {
        if (error instanceof ExternalJobApiError) {
            throw error;
        }
        if (error.name === "AbortError") {
            throw new ExternalJobApiError(
                `${provider} API request timed out after ${DEFAULT_TIMEOUT_MS}ms.`,
                { statusCode: 504, code: "TIMEOUT", provider }
            );
        }
        throw new ExternalJobApiError(
            `Failed to connect to ${provider} API: ${error.message}`,
            { statusCode: 502, code: "NETWORK_ERROR", provider }
        );
    } finally {
        clearTimeout(timer);
    }
};

// -------------------- Provider 1: JSearch (RapidAPI) --------------------
const buildJSearchParams = ({ keyword, location, employmentType, experienceLevel, workMode, page }) => {
    const cleanKeyword = (keyword || "").trim() || "Software Developer";
    const cleanLocation = normalizeLocationText(location);

    const queryParts = [cleanKeyword];
    if (experienceLevel === "fresher" && !/fresher|entry|intern/i.test(cleanKeyword)) {
        queryParts.push("fresher");
    }
    if (workMode === "hybrid" && !/hybrid/i.test(cleanKeyword)) {
        queryParts.push("hybrid");
    }
    if (cleanLocation) {
        const hasIndia = /india/i.test(cleanLocation);
        queryParts.push(`in ${hasIndia ? cleanLocation : `${cleanLocation}, India`}`);
    } else {
        queryParts.push("in India");
    }

    const params = new URLSearchParams({
        query: queryParts.join(" "),
        page: String(page || 1),
        num_pages: "1",
        country: "in",
        date_posted: "month",
    });

    const employmentMap = {
        fulltime: "FULLTIME",
        parttime: "PARTTIME",
        internship: "INTERN",
        contract: "CONTRACTOR",
    };
    if (employmentType && employmentMap[employmentType]) {
        params.set("employment_types", employmentMap[employmentType]);
    }

    const reqMap = {
        fresher: "no_experience",
        "0-1": "under_3_years_experience",
        "1-3": "under_3_years_experience",
        "3-5": "more_than_3_years_experience",
        "5+": "more_than_3_years_experience",
    };
    if (experienceLevel && reqMap[experienceLevel]) {
        params.set("job_requirements", reqMap[experienceLevel]);
    }

    if (workMode === "remote") {
        params.set("remote_jobs_only", "true");
    }

    return params;
};

const normalizeJSearchJob = (item) => {
    const title = item.job_title || "Untitled Role";
    const companyName = item.employer_name || "Unknown Company";
    const city = item.job_city || "";
    const state = item.job_state || "";
    const country = item.job_country === "IN" ? "India" : (item.job_country || "India");
    const location = [city, state, country].filter(Boolean).join(", ") || "India";

    const description = stripHtml(item.job_description || "");
    const workMode = extractWorkMode(item.job_is_remote, title, description, location);
    const jobType = normalizeJobType(item.job_employment_type, title, description);
    const experienceText = extractExperienceText(item.job_required_experience, title, description);
    const { salaryText, salaryLpa } = formatSalaryInfo({
        minSalary: item.job_min_salary,
        maxSalary: item.job_max_salary,
        currency: item.job_salary_currency || "INR",
        period: item.job_salary_period || "YEAR",
    });

    const requirements = Array.isArray(item.job_highlights?.Qualifications)
        ? item.job_highlights.Qualifications.slice(0, 6)
        : Array.isArray(item.job_required_skills)
            ? item.job_required_skills.slice(0, 6)
            : [];

    const postedAt = item.job_posted_at_datetime_utc || new Date().toISOString();
    const publisher = item.job_publisher ? `JSearch (${item.job_publisher})` : "JSearch";

    return {
        _id: makeStableExternalId("jsearch", item.job_id, `${title}|${companyName}|${location}`),
        externalId: item.job_id || null,
        isExternal: true,
        source: publisher,
        sourceProvider: "jsearch",
        title,
        description,
        requirements,
        location,
        workMode,
        jobType,
        experienceText,
        experienceLevel: parseMinExperienceYears(experienceText),
        salaryText,
        salary: salaryLpa,
        position: null,
        company: {
            _id: null,
            companyName,
            logo: item.employer_logo || null,
            website: item.employer_website || null,
            location,
        },
        applyUrl: item.job_apply_link || item.job_google_link || null,
        postedAt,
        createdAt: postedAt,
        applications: [],
    };
};

const fetchFromJSearch = async (filters) => {
    const apiKey = process.env.RAPIDAPI_KEY || process.env.JSEARCH_API_KEY;
    const apiHost = process.env.JSEARCH_API_HOST || "jsearch.p.rapidapi.com";

    if (!apiKey) {
        throw new ExternalJobApiError(
            "JSearch API key is not configured.",
            { statusCode: 503, code: "MISSING_CREDENTIALS", provider: "jsearch" }
        );
    }

    const params = buildJSearchParams(filters);
    const url = `https://${apiHost}/search?${params.toString()}`;

    const data = await fetchWithTimeout(
        url,
        {
            method: "GET",
            headers: {
                "X-RapidAPI-Key": apiKey,
                "X-RapidAPI-Host": apiHost,
            },
        },
        "jsearch"
    );

    const rawJobs = Array.isArray(data?.data) ? data.data : [];
    const normalized = rawJobs.map(normalizeJSearchJob);

    return {
        jobs: normalized,
        provider: "jsearch",
        totalEstimated: normalized.length >= 10 ? (filters.page || 1) * normalized.length + 10 : normalized.length,
        hasMore: normalized.length >= 8,
    };
};

// -------------------- Provider 2: Adzuna India --------------------
const buildAdzunaUrl = ({ keyword, location, employmentType, experienceLevel, workMode, salaryRange, page, limit }) => {
    const appId = process.env.ADZUNA_APP_ID;
    const appKey = process.env.ADZUNA_APP_KEY;
    const country = process.env.ADZUNA_COUNTRY || "in";
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(25, Math.max(5, Number(limit) || 12));

    const whatParts = [(keyword || "").trim() || "Software Developer"];
    if (employmentType === "internship" && !/intern/i.test(whatParts[0])) {
        whatParts.push("internship");
    }
    if (experienceLevel === "fresher" && !/fresher|entry/i.test(whatParts[0])) {
        whatParts.push("fresher");
    }
    if (workMode === "remote" && !/remote/i.test(whatParts[0])) {
        whatParts.push("remote");
    } else if (workMode === "hybrid" && !/hybrid/i.test(whatParts[0])) {
        whatParts.push("hybrid");
    }

    const params = new URLSearchParams({
        app_id: appId,
        app_key: appKey,
        what: whatParts.join(" "),
        results_per_page: String(safeLimit),
        sort_by: "date",
        "content-type": "application/json",
    });

    const cleanLocation = normalizeLocationText(location);
    if (cleanLocation && cleanLocation.toLowerCase() !== "india") {
        params.set("where", cleanLocation);
    }

    if (employmentType === "fulltime") params.set("full_time", "1");
    if (employmentType === "parttime") params.set("part_time", "1");
    if (employmentType === "contract") params.set("contract", "1");

    if (salaryRange) {
        if (salaryRange === "0-6") {
            params.set("salary_max", "600000");
        } else if (salaryRange === "6-10") {
            params.set("salary_min", "600000");
            params.set("salary_max", "1000000");
        } else if (salaryRange === "10-20") {
            params.set("salary_min", "1000000");
            params.set("salary_max", "2000000");
        } else if (salaryRange === "20+") {
            params.set("salary_min", "2000000");
        }
    }

    return `https://api.adzuna.com/v1/api/jobs/${country}/search/${safePage}?${params.toString()}`;
};

const normalizeAdzunaJob = (item) => {
    const title = stripHtml(item.title || "Untitled Role");
    const companyName = item.company?.display_name || "Unknown Company";
    const location = item.location?.display_name || "India";
    const description = stripHtml(item.description || "");
    const workMode = extractWorkMode(null, title, description, location);
    const rawType = `${item.contract_time || ""} ${item.contract_type || ""}`.trim();
    const jobType = normalizeJobType(rawType, title, description);
    const experienceText = extractExperienceText(null, title, description);
    const { salaryText, salaryLpa } = formatSalaryInfo({
        minSalary: item.salary_min,
        maxSalary: item.salary_max,
        currency: "INR",
        period: "YEAR",
    });
    const postedAt = item.created || new Date().toISOString();

    return {
        _id: makeStableExternalId("adzuna", item.id, `${title}|${companyName}|${location}`),
        externalId: item.id ? String(item.id) : null,
        isExternal: true,
        source: "Adzuna",
        sourceProvider: "adzuna",
        title,
        description,
        requirements: item.category?.label ? [item.category.label] : [],
        location,
        workMode,
        jobType,
        experienceText,
        experienceLevel: parseMinExperienceYears(experienceText),
        salaryText,
        salary: salaryLpa,
        position: null,
        company: {
            _id: null,
            companyName,
            logo: null,
            website: null,
            location,
        },
        applyUrl: item.redirect_url || null,
        postedAt,
        createdAt: postedAt,
        applications: [],
    };
};

const fetchFromAdzuna = async (filters) => {
    const appId = process.env.ADZUNA_APP_ID;
    const appKey = process.env.ADZUNA_APP_KEY;

    if (!appId || !appKey) {
        throw new ExternalJobApiError(
            "Adzuna API credentials are not configured.",
            { statusCode: 503, code: "MISSING_CREDENTIALS", provider: "adzuna" }
        );
    }

    const url = buildAdzunaUrl(filters);
    const data = await fetchWithTimeout(url, { method: "GET" }, "adzuna");

    const rawJobs = Array.isArray(data?.results) ? data.results : [];
    const normalized = rawJobs.map(normalizeAdzunaJob);
    const totalCount = Number(data?.count) || normalized.length;
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(25, Math.max(5, Number(filters.limit) || 12));

    return {
        jobs: normalized,
        provider: "adzuna",
        totalEstimated: totalCount,
        hasMore: page * limit < totalCount && normalized.length > 0,
    };
};

// -------------------- Provider 3: Himalayas (Free, No-Key India Search) --------------------
const normalizeHimalayasJob = (item) => {
    const title = stripHtml(item.title || "Untitled Role");
    const companyName = item.companyName || "Unknown Company";
    const locList = Array.isArray(item.locationRestrictions) ? item.locationRestrictions.filter(Boolean) : [];
    const location = locList.length > 0 ? locList.join(", ") : "India / Remote";
    const description = stripHtml(item.excerpt || item.description || "");
    const workMode = extractWorkMode(null, title, `${description} ${item.excerpt || ""}`, location);
    const jobType = normalizeJobType(item.employmentType, title, description);
    const experienceText = extractExperienceText(null, title, description, item.seniority);
    const { salaryText, salaryLpa } = formatSalaryInfo({
        minSalary: item.minSalary,
        maxSalary: item.maxSalary,
        currency: item.currency || "USD",
        period: item.salaryPeriod === "annual" ? "YEAR" : (item.salaryPeriod || "YEAR"),
    });

    const pubMs = typeof item.pubDate === "number"
        ? (item.pubDate < 1e12 ? item.pubDate * 1000 : item.pubDate)
        : Date.now();
    // Clamp future-dated feed timestamps cleanly
    const safeDate = new Date(Math.min(pubMs, Date.now()));
    const postedAt = Number.isNaN(safeDate.getTime()) ? new Date().toISOString() : safeDate.toISOString();

    const rawId = item.guid || item.applicationLink || `${title}|${companyName}`;
    const requirements = Array.isArray(item.categories)
        ? item.categories.map((c) => c.replace(/-/g, " ")).slice(0, 6)
        : [];

    return {
        _id: makeStableExternalId("himalayas", rawId, `${title}|${companyName}|${location}`),
        externalId: rawId,
        isExternal: true,
        source: "Himalayas (India)",
        sourceProvider: "himalayas",
        title,
        description,
        requirements,
        location,
        workMode,
        jobType,
        experienceText,
        experienceLevel: parseMinExperienceYears(experienceText),
        salaryText,
        salary: salaryLpa,
        position: null,
        company: {
            _id: null,
            companyName,
            logo: item.companyLogo || null,
            website: null,
            location,
        },
        applyUrl: item.applicationLink || item.guid || null,
        postedAt,
        createdAt: postedAt,
        applications: [],
    };
};

const fetchFromHimalayas = async (filters) => {
    const safePage = Math.max(1, Number(filters.page) || 1);
    const queryParts = [];
    const cleanKeyword = (filters.keyword || "").trim();

    if (cleanKeyword) {
        queryParts.push(cleanKeyword);
    } else if (filters.employmentType === "internship") {
        queryParts.push("intern");
    } else {
        queryParts.push("software developer");
    }

    if (filters.employmentType === "internship" && !/intern/i.test(queryParts[0])) {
        queryParts.push("intern");
    }
    if (filters.experienceLevel === "fresher" && !/fresher|junior|entry|intern/i.test(queryParts[0])) {
        queryParts.push("junior");
    }

    const cleanLocation = normalizeLocationText(filters.location);
    if (cleanLocation && cleanLocation.toLowerCase() !== "india") {
        queryParts.push(cleanLocation);
    }

    const params = new URLSearchParams({
        q: queryParts.join(" "),
        country: "IN",
        page: String(safePage),
    });

    const url = `https://himalayas.app/jobs/api/search?${params.toString()}`;
    const data = await fetchWithTimeout(url, { method: "GET" }, "himalayas");

    const rawJobs = Array.isArray(data?.jobs) ? data.jobs : [];
    const normalized = rawJobs.map(normalizeHimalayasJob);
    const totalCount = Number(data?.totalCount) || normalized.length;
    const perPage = Number(data?.limit) || 20;

    return {
        jobs: normalized,
        provider: "himalayas",
        totalEstimated: totalCount,
        hasMore: safePage * perPage < totalCount && normalized.length > 0,
    };
};

// -------------------- Provider 4: Remotive (Free, No-Key Backup) --------------------
const normalizeRemotiveJob = (item) => {
    const title = stripHtml(item.title || "Untitled Role");
    const companyName = item.company_name || "Unknown Company";
    const location = item.candidate_required_location || "Worldwide / Remote";
    const description = stripHtml(item.description || "");
    const workMode = extractWorkMode(true, title, description, location);
    const jobType = normalizeJobType(item.job_type, title, description);
    const experienceText = extractExperienceText(null, title, description);
    const { salaryText, salaryLpa } = formatSalaryInfo({
        rawText: item.salary,
    });
    const postedAt = item.publication_date || new Date().toISOString();

    return {
        _id: makeStableExternalId("remotive", item.id, `${title}|${companyName}|${location}`),
        externalId: item.id ? String(item.id) : null,
        isExternal: true,
        source: "Remotive",
        sourceProvider: "remotive",
        title,
        description,
        requirements: Array.isArray(item.tags) ? item.tags.slice(0, 6) : [],
        location,
        workMode,
        jobType,
        experienceText,
        experienceLevel: parseMinExperienceYears(experienceText),
        salaryText,
        salary: salaryLpa,
        position: null,
        company: {
            _id: null,
            companyName,
            logo: item.company_logo || item.company_logo_url || null,
            website: null,
            location,
        },
        applyUrl: item.url || null,
        postedAt,
        createdAt: postedAt,
        applications: [],
    };
};

const fetchFromRemotive = async (filters) => {
    const cleanKeyword = (filters.keyword || "").trim() || "developer";
    const params = new URLSearchParams({
        search: cleanKeyword,
        limit: String(Math.min(30, (Number(filters.page) || 1) * (Number(filters.limit) || 12))),
    });
    const url = `https://remotive.com/api/remote-jobs?${params.toString()}`;
    const data = await fetchWithTimeout(url, { method: "GET" }, "remotive");

    const rawJobs = Array.isArray(data?.jobs) ? data.jobs : [];
    const normalized = rawJobs.map(normalizeRemotiveJob);
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(25, Math.max(5, Number(filters.limit) || 12));
    const offset = (page - 1) * limit;
    const paged = normalized.slice(offset, offset + limit);

    return {
        jobs: paged,
        provider: "remotive",
        totalEstimated: normalized.length,
        hasMore: offset + limit < normalized.length,
    };
};

const applyPostFilters = (jobs, { workMode, employmentType, experienceLevel, salaryRange, location }) => {
    const cleanLocation = normalizeLocationText(location).toLowerCase();

    return jobs.filter((job) => {
        if (cleanLocation && cleanLocation !== "india") {
            const locHaystack = `${job.location || ""} ${job.title || ""} ${job.description || ""}`.toLowerCase();
            if (!locHaystack.includes(cleanLocation)) {
                return false;
            }
        }

        if (workMode && workMode !== "all") {
            const jobMode = (job.workMode || "").toLowerCase();
            if (workMode === "remote" && jobMode !== "remote") return false;
            if (workMode === "hybrid" && jobMode !== "hybrid") return false;
            if (workMode === "onsite" && jobMode !== "on-site") return false;
        }

        if (employmentType && employmentType !== "all") {
            const jt = (job.jobType || "").toLowerCase();
            if (employmentType === "fulltime" && !jt.includes("full")) return false;
            if (employmentType === "parttime" && !jt.includes("part")) return false;
            if (employmentType === "internship" && !jt.includes("intern")) return false;
            if (employmentType === "contract" && !jt.includes("contract")) return false;
        }

        if (experienceLevel && experienceLevel !== "all") {
            const yrs = job.experienceLevel;
            const expTxt = (job.experienceText || "").toLowerCase();
            if (experienceLevel === "fresher") {
                if (yrs !== null && yrs > 1 && !expTxt.includes("fresher")) return false;
            } else if (experienceLevel === "0-1") {
                if (yrs !== null && yrs > 2) return false;
            } else if (experienceLevel === "1-3") {
                if (yrs !== null && (yrs < 1 || yrs > 4)) return false;
            } else if (experienceLevel === "3-5") {
                if (yrs !== null && (yrs < 2 || yrs > 6)) return false;
            } else if (experienceLevel === "5+") {
                if (yrs !== null && yrs < 4) return false;
            }
        }

        if (salaryRange && salaryRange !== "all" && job.salary !== null) {
            if (salaryRange === "0-6" && job.salary > 6) return false;
            if (salaryRange === "6-10" && (job.salary < 6 || job.salary > 10)) return false;
            if (salaryRange === "10-20" && (job.salary < 10 || job.salary > 20)) return false;
            if (salaryRange === "20+" && job.salary < 20) return false;
        }

        return true;
    });
};

export const deduplicateJobs = (jobs = []) => {
    const seenIds = new Set();
    const seenSignatures = new Set();
    const result = [];

    for (const job of jobs) {
        if (!job || !job.title) continue;
        const id = job._id ? String(job._id) : null;
        const companyName = (job.company?.companyName || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
        const title = (job.title || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
        const location = (job.location || "").split(",")[0].trim().toLowerCase().replace(/[^a-z0-9]/g, "");
        const signature = `${title}|${companyName}|${location}`;

        if (id && seenIds.has(id)) continue;
        if (seenSignatures.has(signature)) continue;

        if (id) seenIds.add(id);
        seenSignatures.add(signature);
        result.push(job);
    }

    return result;
};

const getConfiguredProviders = (preferredProvider = "") => {
    const hasJSearch = Boolean(process.env.RAPIDAPI_KEY || process.env.JSEARCH_API_KEY);
    const hasAdzuna = Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);
    const configuredPref = (preferredProvider || process.env.JOB_API_PROVIDER || "auto").toLowerCase();

    if (configuredPref === "jsearch") return hasJSearch ? ["jsearch"] : [];
    if (configuredPref === "adzuna") return hasAdzuna ? ["adzuna"] : [];
    if (configuredPref === "himalayas") return ["himalayas"];
    if (configuredPref === "remotive") return ["remotive"];

    const providers = [];
    if (hasJSearch) providers.push("jsearch");
    if (hasAdzuna) providers.push("adzuna");
    // Built-in free, no-key providers targeting India & remote tech jobs
    providers.push("himalayas", "remotive");
    return providers;
};

export const getExternalJobsStatus = () => {
    const hasJSearch = Boolean(process.env.RAPIDAPI_KEY || process.env.JSEARCH_API_KEY);
    const hasAdzuna = Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);
    return {
        configured: true,
        providers: {
            jsearch: hasJSearch,
            adzuna: hasAdzuna,
            himalayas: true,
            remotive: true,
        },
        preferredProvider: (process.env.JOB_API_PROVIDER || "auto").toLowerCase(),
    };
};

const runProviderFetch = (provider, filters) => {
    switch (provider) {
        case "jsearch":
            return fetchFromJSearch(filters);
        case "adzuna":
            return fetchFromAdzuna(filters);
        case "himalayas":
            return fetchFromHimalayas(filters);
        case "remotive":
            return fetchFromRemotive(filters);
        default:
            throw new ExternalJobApiError(`Unknown job provider: ${provider}`, { statusCode: 400, code: "INVALID_PROVIDER" });
    }
};

export const fetchExternalJobs = async (rawFilters = {}) => {
    const filters = {
        keyword: String(rawFilters.keyword || "").trim(),
        location: normalizeLocationText(rawFilters.location || ""),
        employmentType: String(rawFilters.employmentType || "all").toLowerCase(),
        experienceLevel: String(rawFilters.experienceLevel || "all").toLowerCase(),
        workMode: String(rawFilters.workMode || "all").toLowerCase(),
        salaryRange: String(rawFilters.salaryRange || "all").toLowerCase(),
        page: Math.max(1, Number(rawFilters.page) || 1),
        limit: Math.min(25, Math.max(5, Number(rawFilters.limit) || 12)),
        provider: String(rawFilters.provider || "").toLowerCase(),
    };

    const providers = getConfiguredProviders(filters.provider);
    if (providers.length === 0) {
        throw new ExternalJobApiError(
            "Selected job API provider credentials are not configured in Server/.env.",
            { statusCode: 503, code: "MISSING_CREDENTIALS" }
        );
    }

    const cacheKey = JSON.stringify({ ...filters, providers });
    const cached = getCache(cacheKey);
    if (cached) {
        return { ...cached, cached: true };
    }

    let lastError = null;
    for (const provider of providers) {
        try {
            const rawResult = await runProviderFetch(provider, filters);

            const deduped = deduplicateJobs(rawResult.jobs);
            const filtered = applyPostFilters(deduped, filters);
            const hasStrictFilter =
                (filters.location && filters.location.toLowerCase() !== "india") ||
                filters.workMode !== "all" ||
                filters.employmentType !== "all" ||
                filters.experienceLevel !== "all";

            const finalJobs = filtered.length > 0 || hasStrictFilter ? filtered : deduped;
            const slicedJobs = finalJobs.slice(0, filters.limit);
            cacheNormalizedJobs(slicedJobs);

            const payload = {
                jobs: slicedJobs,
                provider: rawResult.provider,
                cached: false,
                pagination: {
                    page: filters.page,
                    limit: filters.limit,
                    count: slicedJobs.length,
                    totalEstimated: rawResult.totalEstimated,
                    hasMore: rawResult.hasMore,
                },
            };

            setCache(cacheKey, payload);
            return payload;
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new ExternalJobApiError("Unable to fetch external job listings.");
};
