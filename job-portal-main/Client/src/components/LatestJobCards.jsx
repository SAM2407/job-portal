import React from 'react'
import { Badge } from './ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import { ExternalLink, MapPin } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

function LatestJobCards({ job }) {
    const navigate = useNavigate();

    const companyName = job?.company?.companyName || "Company";
    const companyInitials = companyName
        .split(" ")
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() || "")
        .join("");

    const salaryDisplay =
        job?.salaryText ||
        (job?.salary !== undefined && job?.salary !== null ? `₹${job.salary} LPA` : "Not disclosed");

    const openDetails = () => {
        navigate(`/description/${encodeURIComponent(job._id)}`, { state: { job } });
    };

    return (
        <div
            onClick={openDetails}
            className='p-5 rounded-md shadow-lg bg-white border border-gray-100 cursor-pointer hover:scale-[1.03] transition-all duration-300 flex flex-col justify-between h-full'
        >
            <div>
                <div className='flex items-start justify-between gap-2'>
                    <div className='flex items-center gap-3 min-w-0'>
                        <Avatar className="h-10 w-10 border border-gray-200 shrink-0">
                            <AvatarImage src={job?.company?.logo || undefined} alt={companyName} />
                            <AvatarFallback className="bg-purple-100 text-[#6A38C2] font-bold text-xs">
                                {companyInitials || "JP"}
                            </AvatarFallback>
                        </Avatar>
                        <div className='min-w-0'>
                            <h1 className='font-medium text-base truncate'>{companyName}</h1>
                            <p className='text-xs text-gray-500 flex items-center gap-1 truncate'>
                                <MapPin className='h-3 w-3 shrink-0' />
                                <span className='truncate'>{job?.location || "India"}</span>
                            </p>
                        </div>
                    </div>
                    <Badge
                        variant="outline"
                        className={
                            job?.isExternal
                                ? "text-[11px] border-blue-200 bg-blue-50 text-blue-700 shrink-0 max-w-[130px] truncate"
                                : "text-[11px] border-purple-200 bg-purple-50 text-[#6A38C2] shrink-0"
                        }
                    >
                        {job?.isExternal ? (job?.source || "External") : "Platform"}
                    </Badge>
                </div>

                <div className='mt-3'>
                    <h1 className='font-bold text-lg my-1 line-clamp-1'>{job?.title}</h1>
                    <p className='text-sm text-gray-600 line-clamp-2'>{job?.description}</p>
                </div>
            </div>

            <div className='mt-4'>
                <div className='flex flex-wrap items-center gap-2'>
                    {job?.jobType && (
                        <Badge className="text-[#F83002] font-bold" variant="ghost">
                            {job.jobType}
                        </Badge>
                    )}
                    {job?.workMode && (
                        <Badge className="text-emerald-700 font-bold" variant="ghost">
                            {job.workMode}
                        </Badge>
                    )}
                    <Badge className="text-[#7209b7] font-bold" variant="ghost">
                        {salaryDisplay}
                    </Badge>
                    {!job?.isExternal && job?.position && (
                        <Badge className="text-blue-700 font-bold" variant="ghost">
                            {job.position} Positions
                        </Badge>
                    )}
                </div>

                {job?.isExternal && job?.applyUrl && (
                    <div className='mt-3 pt-2 border-t border-gray-100 flex justify-end'>
                        <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="text-xs text-[#6A38C2] border-purple-200 hover:bg-purple-50"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                                Apply Externally
                                <ExternalLink className='h-3 w-3 ml-1' />
                            </a>
                        </Button>
                    </div>
                )}
            </div>
        </div>
    )
}

export default LatestJobCards
