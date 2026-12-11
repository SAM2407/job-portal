import React from 'react'
import LatestJobCards from './LatestJobCards';
import JobCardSkeleton from './JobCardSkeleton';
import { useSelector } from 'react-redux';
import { motion } from "framer-motion"
import { AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from './ui/button';
import { useNavigate } from 'react-router-dom';

function LatestJobs() {
    const navigate = useNavigate();
    const { allJobs, jobsLoading, externalError, hasFetchedOnce } = useSelector(state => state.job);

    return (
        <motion.div
            initial={{ opacity: 0.2, y: 100 }}
            transition={{ duration: 1 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{}}
            className='px-[5%] w-full my-20'
        >
            <div className='flex flex-wrap items-center justify-between gap-3'>
                <h1 className='text-xl sm:text-3xl lg:text-4xl font-bold'>
                    <span className='text-[#6A38C2]'>Latest & Top</span> Job Openings
                </h1>
                <Button
                    variant="outline"
                    onClick={() => navigate("/jobs")}
                    className="cursor-pointer text-[#6A38C2] border-purple-200 hover:bg-purple-50"
                >
                    View All Jobs
                    <ArrowRight className='h-4 w-4 ml-1.5' />
                </Button>
            </div>

            {externalError && (
                <div className='mt-4 p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-start gap-2'>
                    <AlertCircle className='h-4 w-4 mt-0.5 shrink-0' />
                    <span>{externalError}</span>
                </div>
            )}

            <div className='grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 my-5'>
                {jobsLoading ? (
                    Array.from({ length: 6 }).map((_, idx) => <JobCardSkeleton key={idx} />)
                ) : allJobs.length > 0 ? (
                    allJobs.slice(0, 6).map((job) => (
                        <LatestJobCards key={job._id} job={job} />
                    ))
                ) : hasFetchedOnce ? (
                    <div className='col-span-full text-center py-10 text-gray-500'>
                        No Jobs Found
                    </div>
                ) : null}
            </div>
        </motion.div>
    )
}

export default LatestJobs
