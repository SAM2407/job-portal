import React, { useEffect, useState } from 'react'
import Navbar from './shared/Navbar'
import Footer from './shared/Footer'
import Job from './Job'
import JobCardSkeleton from './JobCardSkeleton'
import { useDispatch, useSelector } from 'react-redux'
import { resetJobFilters, setJobFilters } from '@/redux/jobSlice'
import useGetAllJobs from '@/hooks/useGetAllJobs'
import { motion } from "framer-motion"
import { Input } from './ui/input'
import { Button } from './ui/button'
import { AlertCircle, Loader2, MapPin, Search } from 'lucide-react'

const Browse = () => {
    const dispatch = useDispatch();
    const { loadMore } = useGetAllJobs({ autoFetch: true });

    const {
        allJobs,
        filters,
        jobsLoading,
        loadingMore,
        externalError,
        hasFetchedOnce,
        pagination,
    } = useSelector(store => store.job);

    const [keywordInput, setKeywordInput] = useState(filters.keyword || "");
    const [locationInput, setLocationInput] = useState(filters.location || "");

    useEffect(() => {
        setKeywordInput(filters.keyword || "");
        setLocationInput(filters.location || "");
    }, [filters.keyword, filters.location]);

    const handleSearch = (e) => {
        e.preventDefault();
        dispatch(setJobFilters({
            keyword: keywordInput.trim(),
            location: locationInput.trim(),
        }));
    };

    const handleReset = () => {
        setKeywordInput("");
        setLocationInput("");
        dispatch(resetJobFilters());
    };

    return (
        <div className='min-h-screen flex flex-col'>
            <Navbar />

            <div className='px-[5%] lg:px-[10%] w-full my-8 flex-1'>
                <form
                    onSubmit={handleSearch}
                    className='bg-white p-3 rounded-lg border border-gray-200 shadow-sm mb-6 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center'
                >
                    <div className='flex items-center gap-2 flex-1 border border-gray-200 rounded-md px-3 py-1'>
                        <Search className='h-4 w-4 text-gray-400 shrink-0' />
                        <Input
                            type="text"
                            placeholder="Search roles, skills, companies..."
                            value={keywordInput}
                            onChange={(e) => setKeywordInput(e.target.value)}
                            className="border-none shadow-none focus-visible:ring-0 px-0 h-8"
                        />
                    </div>
                    <div className='flex items-center gap-2 sm:w-56 border border-gray-200 rounded-md px-3 py-1'>
                        <MapPin className='h-4 w-4 text-gray-400 shrink-0' />
                        <Input
                            type="text"
                            placeholder="Location (e.g. Bengaluru)"
                            value={locationInput}
                            onChange={(e) => setLocationInput(e.target.value)}
                            className="border-none shadow-none focus-visible:ring-0 px-0 h-8"
                        />
                    </div>
                    <div className='flex gap-2'>
                        <Button type="submit" className='bg-[#6A38C2] hover:bg-[#5b30a6] cursor-pointer flex-1 sm:flex-initial'>
                            Search
                        </Button>
                        <Button type="button" variant="outline" onClick={handleReset} className='cursor-pointer'>
                            Clear
                        </Button>
                    </div>
                </form>

                {/* Quick Filter Pills */}
                <div className='flex flex-wrap gap-2 mb-6'>
                    {[
                        { label: "All Types", key: "employmentType", val: "all" },
                        { label: "Full-time", key: "employmentType", val: "fulltime" },
                        { label: "Internship", key: "employmentType", val: "internship" },
                        { label: "Part-time", key: "employmentType", val: "parttime" },
                    ].map((pill) => (
                        <Button
                            key={`${pill.key}-${pill.val}`}
                            type="button"
                            size="sm"
                            variant={filters[pill.key] === pill.val ? "default" : "outline"}
                            className={filters[pill.key] === pill.val ? "bg-[#6A38C2] hover:bg-[#5b30a6] cursor-pointer" : "cursor-pointer"}
                            onClick={() => dispatch(setJobFilters({ [pill.key]: pill.val }))}
                        >
                            {pill.label}
                        </Button>
                    ))}
                    <Button
                        type="button"
                        size="sm"
                        variant={filters.experienceLevel === "fresher" ? "default" : "outline"}
                        className={filters.experienceLevel === "fresher" ? "bg-[#F83002] hover:bg-[#d92b02] cursor-pointer" : "cursor-pointer"}
                        onClick={() =>
                            dispatch(setJobFilters({
                                experienceLevel: filters.experienceLevel === "fresher" ? "all" : "fresher"
                            }))
                        }
                    >
                        Freshers
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={filters.workMode === "remote" ? "default" : "outline"}
                        className={filters.workMode === "remote" ? "bg-emerald-600 hover:bg-emerald-700 cursor-pointer" : "cursor-pointer"}
                        onClick={() =>
                            dispatch(setJobFilters({
                                workMode: filters.workMode === "remote" ? "all" : "remote"
                            }))
                        }
                    >
                        Remote
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={filters.workMode === "hybrid" ? "default" : "outline"}
                        className={filters.workMode === "hybrid" ? "bg-emerald-600 hover:bg-emerald-700 cursor-pointer" : "cursor-pointer"}
                        onClick={() =>
                            dispatch(setJobFilters({
                                workMode: filters.workMode === "hybrid" ? "all" : "hybrid"
                            }))
                        }
                    >
                        Hybrid
                    </Button>
                </div>

                <motion.h1
                    initial={{ opacity: 0.2, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    className='font-bold text-xl my-4'
                >
                    Search Results ({allJobs.length})
                    {filters.keyword ? <span className='text-[#6A38C2] ml-2 text-base font-medium'>for "{filters.keyword}"</span> : null}
                </motion.h1>

                {externalError && (
                    <div className='mb-6 p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2'>
                        <AlertCircle className='h-4 w-4 mt-0.5 shrink-0' />
                        <span>{externalError}</span>
                    </div>
                )}

                {jobsLoading ? (
                    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pb-5'>
                        {Array.from({ length: 6 }).map((_, idx) => (
                            <JobCardSkeleton key={idx} />
                        ))}
                    </div>
                ) : allJobs.length <= 0 && hasFetchedOnce ? (
                    <div className='text-gray-600 text-center py-14 bg-white border border-gray-100 rounded-lg shadow-sm'>
                        <p className='text-xl font-semibold'>No Jobs Found!</p>
                        <p className='text-sm text-gray-500 mt-1'>Try another keyword, location, or clear active filters.</p>
                        <Button onClick={handleReset} variant="outline" className="mt-4 cursor-pointer">
                            Show All India Jobs
                        </Button>
                    </div>
                ) : (
                    <div className='pb-5'>
                        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'>
                            {allJobs.map((job) => (
                                <Job key={job._id} job={job} />
                            ))}
                        </div>

                        {pagination?.hasMore && filters.source !== "internal" && (
                            <div className='flex justify-center mt-8'>
                                <Button
                                    onClick={loadMore}
                                    disabled={loadingMore}
                                    variant="outline"
                                    className="px-8 cursor-pointer border-[#6A38C2] text-[#6A38C2] hover:bg-purple-50"
                                >
                                    {loadingMore ? (
                                        <>
                                            <Loader2 className='h-4 w-4 mr-2 animate-spin' />
                                            Loading more jobs...
                                        </>
                                    ) : (
                                        "Load More Jobs"
                                    )}
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <Footer />
        </div>
    )
}

export default Browse
