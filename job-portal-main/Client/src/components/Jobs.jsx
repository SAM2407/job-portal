import React, { useState } from 'react'
import Navbar from './shared/Navbar'
import Footer from './shared/Footer'
import FilterCard from './FilterCard'
import Job from './Job'
import JobCardSkeleton from './JobCardSkeleton'
import { useDispatch, useSelector } from 'react-redux'
import { motion } from 'framer-motion'
import useGetAllJobs from '@/hooks/useGetAllJobs'
import { resetJobFilters, setJobFilters } from '@/redux/jobSlice'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { AlertCircle, Loader2, MapPin, Search, SlidersHorizontal } from 'lucide-react'

function Jobs() {
    const dispatch = useDispatch();
    const { loadMore } = useGetAllJobs({ autoFetch: true });

    const {
        allJobs,
        internalJobs,
        externalJobs,
        filters,
        jobsLoading,
        loadingMore,
        externalError,
        hasFetchedOnce,
        pagination,
    } = useSelector(state => state.job);

    const [keywordInput, setKeywordInput] = useState(filters.keyword || "");
    const [locationInput, setLocationInput] = useState(filters.location || "");
    const [isFilterBoxOpen, setIsFilterBoxOpen] = useState(false);

    React.useEffect(() => {
        setKeywordInput(filters.keyword || "");
        setLocationInput(filters.location || "");
    }, [filters.keyword, filters.location]);

    const handleSearchSubmit = (e) => {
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
            <div className='sm:px-[5%] max-sm:px-4 lg:px-[8%] mt-5 flex-1'>
                {/* Top Search Bar */}
                <form
                    onSubmit={handleSearchSubmit}
                    className='bg-white p-3 rounded-lg border border-gray-200 shadow-sm mb-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center'
                >
                    <div className='flex items-center gap-2 flex-1 border border-gray-200 rounded-md px-3 py-1'>
                        <Search className='h-4 w-4 text-gray-400 shrink-0' />
                        <Input
                            type="text"
                            placeholder="Search job title, skills, or company (e.g. Java Developer, Data Analyst)"
                            value={keywordInput}
                            onChange={(e) => setKeywordInput(e.target.value)}
                            className="border-none shadow-none focus-visible:ring-0 px-0 h-8"
                        />
                    </div>
                    <div className='flex items-center gap-2 sm:w-60 border border-gray-200 rounded-md px-3 py-1'>
                        <MapPin className='h-4 w-4 text-gray-400 shrink-0' />
                        <Input
                            type="text"
                            placeholder="Location (default: India)"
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

                <div className='sm:flex gap-6 mx-0 px-0 items-start'>
                    <div className='sm:w-64 shrink-0 max-sm:hidden'>
                        <FilterCard />
                    </div>

                    <div className='sm:hidden mb-4'>
                        <div className='flex justify-end'>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsFilterBoxOpen(!isFilterBoxOpen)}
                                className='cursor-pointer'
                            >
                                <SlidersHorizontal className='h-4 w-4 mr-2' />
                                {isFilterBoxOpen ? "Hide Filters" : "Filters"}
                            </Button>
                        </div>
                        {isFilterBoxOpen && (
                            <div className='mt-3'>
                                <FilterCard />
                            </div>
                        )}
                    </div>

                    <div className="w-full min-w-0">
                        <div className='flex flex-wrap items-center justify-between gap-2 mb-4'>
                            <p className='text-sm text-gray-600'>
                                Showing <span className='font-semibold text-gray-900'>{allJobs.length}</span> jobs
                                {internalJobs.length > 0 || externalJobs.length > 0 ? (
                                    <span className='text-xs text-gray-500 ml-2'>
                                        ({internalJobs.length} Platform • {externalJobs.length} External)
                                    </span>
                                ) : null}
                            </p>
                        </div>

                        {externalError && (
                            <div className='mb-4 p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2'>
                                <AlertCircle className='h-4 w-4 mt-0.5 shrink-0' />
                                <span>{externalError}</span>
                            </div>
                        )}

                        {jobsLoading ? (
                            <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-5'>
                                {Array.from({ length: 6 }).map((_, idx) => (
                                    <JobCardSkeleton key={idx} />
                                ))}
                            </div>
                        ) : allJobs.length <= 0 && hasFetchedOnce ? (
                            <div className='text-center py-16 bg-white border border-gray-100 rounded-lg shadow-sm'>
                                <p className='text-lg font-semibold text-gray-700'>No Jobs Found</p>
                                <p className='text-sm text-gray-500 mt-1'>
                                    Try adjusting your search keywords, location, or filters.
                                </p>
                                <Button onClick={handleReset} variant="outline" className="mt-4 cursor-pointer">
                                    Reset Filters
                                </Button>
                            </div>
                        ) : (
                            <div className='pb-8'>
                                <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'>
                                    {allJobs.map((job) => (
                                        <motion.div
                                            initial={{ opacity: 0, y: 15 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.25 }}
                                            key={job._id}
                                        >
                                            <Job job={job} />
                                        </motion.div>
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
                </div>
            </div>
            <Footer />
        </div>
    )
}

export default Jobs
