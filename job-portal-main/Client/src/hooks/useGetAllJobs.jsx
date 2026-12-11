import { useCallback, useEffect, useRef } from 'react';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { JOB_API_END_POINT } from '@/utils/constant';
import {
    setCombinedJobsResult,
    setJobsLoading,
    setLoadingMore,
} from '@/redux/jobSlice';

const buildQueryString = (filters, page = 1, limit = 12) => {
    const params = new URLSearchParams();
    if (filters.keyword?.trim()) params.set("keyword", filters.keyword.trim());
    if (filters.location?.trim()) params.set("location", filters.location.trim());
    if (filters.employmentType && filters.employmentType !== "all") {
        params.set("employmentType", filters.employmentType);
    }
    if (filters.experienceLevel && filters.experienceLevel !== "all") {
        params.set("experienceLevel", filters.experienceLevel);
    }
    if (filters.workMode && filters.workMode !== "all") {
        params.set("workMode", filters.workMode);
    }
    if (filters.salaryRange && filters.salaryRange !== "all") {
        params.set("salaryRange", filters.salaryRange);
    }
    params.set("page", String(page));
    params.set("limit", String(limit));
    return params.toString();
};

const useGetAllJobs = ({ autoFetch = true } = {}) => {
    const dispatch = useDispatch();
    const { filters, pagination, internalJobs } = useSelector((store) => store.job);
    const activeRequestId = useRef(0);

    const fetchJobs = useCallback(
        async ({ page = 1, append = false, customFilters = null } = {}) => {
            const activeFilters = customFilters || filters;
            const requestId = ++activeRequestId.current;
            const limit = pagination?.limit || 12;
            const qs = buildQueryString(activeFilters, page, limit);
            const source = activeFilters.source || "all";

            if (append) {
                dispatch(setLoadingMore(true));
            } else {
                dispatch(setJobsLoading(true));
            }

            try {
                const shouldFetchInternal = !append && (source === "all" || source === "internal");
                const shouldFetchExternal = source === "all" || source === "external";

                const internalPromise = shouldFetchInternal
                    ? axios.get(`${JOB_API_END_POINT}/get?${qs}`, { withCredentials: true })
                    : Promise.resolve(null);

                const externalPromise = shouldFetchExternal
                    ? axios.get(`${JOB_API_END_POINT}/external?${qs}`, { withCredentials: true })
                    : Promise.resolve(null);

                const [internalRes, externalRes] = await Promise.allSettled([
                    internalPromise,
                    externalPromise,
                ]);

                // Ignore stale responses if a newer search started
                if (requestId !== activeRequestId.current) return;

                let nextInternalJobs = append ? internalJobs : [];
                if (shouldFetchInternal) {
                    if (internalRes.status === "fulfilled" && internalRes.value?.data?.success) {
                        nextInternalJobs = internalRes.value.data.jobs || [];
                    } else if (internalRes.status === "rejected") {
                        console.error("Failed to fetch internal jobs:", internalRes.reason);
                    }
                }

                let nextExternalJobs = [];
                let externalError = null;
                let externalErrorCode = null;
                let externalProvider = null;
                let nextPagination = {
                    page,
                    limit,
                    hasMore: false,
                    totalEstimated: 0,
                };

                if (shouldFetchExternal) {
                    if (externalRes.status === "fulfilled" && externalRes.value?.data?.success) {
                        nextExternalJobs = externalRes.value.data.jobs || [];
                        externalProvider = externalRes.value.data.provider || null;
                        nextPagination = externalRes.value.data.pagination || nextPagination;
                    } else if (externalRes.status === "rejected") {
                        const errPayload = externalRes.reason?.response?.data;
                        externalError =
                            errPayload?.message ||
                            "Unable to load external job listings right now. Showing available internal jobs.";
                        externalErrorCode = errPayload?.errorCode || "EXTERNAL_API_ERROR";
                    } else if (externalRes.value?.data && !externalRes.value.data.success) {
                        externalError = externalRes.value.data.message;
                        externalErrorCode = externalRes.value.data.errorCode || "EXTERNAL_API_ERROR";
                    }
                }

                dispatch(
                    setCombinedJobsResult({
                        internalJobs: nextInternalJobs,
                        externalJobs: nextExternalJobs,
                        append,
                        externalError,
                        externalErrorCode,
                        externalProvider,
                        pagination: nextPagination,
                    })
                );
            } finally {
                if (requestId === activeRequestId.current) {
                    dispatch(setJobsLoading(false));
                    dispatch(setLoadingMore(false));
                }
            }
        },
        [dispatch, filters, pagination?.limit, internalJobs]
    );

    useEffect(() => {
        if (!autoFetch) return;
        const debounceTimer = setTimeout(() => {
            fetchJobs({ page: 1, append: false });
        }, 250);

        return () => clearTimeout(debounceTimer);
        // Re-fetch when filter values change
    }, [
        autoFetch,
        filters.keyword,
        filters.location,
        filters.employmentType,
        filters.experienceLevel,
        filters.workMode,
        filters.salaryRange,
        filters.source,
    ]);

    const loadMore = useCallback(() => {
        const nextPage = (pagination?.page || 1) + 1;
        return fetchJobs({ page: nextPage, append: true });
    }, [fetchJobs, pagination?.page]);

    return {
        fetchJobs,
        loadMore,
    };
};

export default useGetAllJobs;
