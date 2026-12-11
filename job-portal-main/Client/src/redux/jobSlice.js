import { createSlice } from "@reduxjs/toolkit";

export const initialJobFilters = {
    keyword: "",
    location: "",
    employmentType: "all",
    experienceLevel: "all",
    workMode: "all",
    salaryRange: "all",
    source: "all",
};

const deduplicateCombinedJobs = (jobs = []) => {
    const seen = new Set();
    return jobs.filter((job) => {
        if (!job || !job._id) return false;
        if (seen.has(job._id)) return false;
        seen.add(job._id);
        return true;
    });
};

const jobSlice = createSlice({
    name: "job",
    initialState: {
        allJobs: [],
        internalJobs: [],
        externalJobs: [],
        allAdminJobs: [],
        singleJob: null,
        searchJobByText: "",
        allAppliedJobs: [],
        searchedQuery: "",
        filters: { ...initialJobFilters },
        jobsLoading: false,
        loadingMore: false,
        externalError: null,
        externalErrorCode: null,
        externalProvider: null,
        hasFetchedOnce: false,
        pagination: {
            page: 1,
            limit: 12,
            hasMore: false,
            totalEstimated: 0,
        },
    },
    reducers: {
        setAllJobs: (state, action) => {
            state.allJobs = action.payload;
        },
        setCombinedJobsResult: (state, action) => {
            const {
                internalJobs = [],
                externalJobs = [],
                append = false,
                externalError = null,
                externalErrorCode = null,
                externalProvider = null,
                pagination = null,
            } = action.payload;

            if (append) {
                const mergedExternal = deduplicateCombinedJobs([
                    ...state.externalJobs,
                    ...externalJobs,
                ]);
                state.externalJobs = mergedExternal;
                state.allJobs = deduplicateCombinedJobs([
                    ...state.internalJobs,
                    ...mergedExternal,
                ]);
            } else {
                state.internalJobs = internalJobs;
                state.externalJobs = externalJobs;
                state.allJobs = deduplicateCombinedJobs([
                    ...internalJobs,
                    ...externalJobs,
                ]);
            }

            state.externalError = externalError;
            state.externalErrorCode = externalErrorCode;
            state.externalProvider = externalProvider;
            if (pagination) {
                state.pagination = pagination;
            }
            state.hasFetchedOnce = true;
        },
        setJobsLoading: (state, action) => {
            state.jobsLoading = action.payload;
        },
        setLoadingMore: (state, action) => {
            state.loadingMore = action.payload;
        },
        setSingleJob: (state, action) => {
            state.singleJob = action.payload;
        },
        setAllAdminJobs: (state, action) => {
            state.allAdminJobs = action.payload;
        },
        setSearchJobByText: (state, action) => {
            state.searchJobByText = action.payload;
        },
        setAllAppliedJobs: (state, action) => {
            state.allAppliedJobs = action.payload;
        },
        setSearchedQuery: (state, action) => {
            state.searchedQuery = action.payload;
            state.filters.keyword = action.payload;
        },
        setJobFilters: (state, action) => {
            state.filters = {
                ...state.filters,
                ...action.payload,
            };
            if (action.payload.keyword !== undefined) {
                state.searchedQuery = action.payload.keyword;
            }
        },
        resetJobFilters: (state) => {
            state.filters = { ...initialJobFilters };
            state.searchedQuery = "";
        },
    },
});

export const {
    setAllJobs,
    setCombinedJobsResult,
    setJobsLoading,
    setLoadingMore,
    setSingleJob,
    setAllAdminJobs,
    setSearchJobByText,
    setAllAppliedJobs,
    setSearchedQuery,
    setJobFilters,
    resetJobFilters,
} = jobSlice.actions;

export default jobSlice.reducer;
