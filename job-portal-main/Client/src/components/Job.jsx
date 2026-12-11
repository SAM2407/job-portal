import React from 'react'
import { Button } from './ui/button'
import { Briefcase, Clock, ExternalLink, Globe, MapPin } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Badge } from './ui/badge'
import { useNavigate } from 'react-router-dom'

const Job = ({ job }) => {
    const navigate = useNavigate();

    const daysAgoFunction = (dateInput) => {
        if (!dateInput) return null;
        const createdAt = new Date(dateInput);
        if (Number.isNaN(createdAt.getTime())) return null;
        const currentDate = new Date();
        const differenceInTime = currentDate.getTime() - createdAt.getTime();
        const differenceInDays = Math.floor(differenceInTime / (1000 * 3600 * 24));
        return Math.max(0, differenceInDays);
    };

    const daysAgo = daysAgoFunction(job?.postedAt || job?.createdAt);
    const postedLabel = daysAgo === null ? "Recent" : daysAgo === 0 ? "Today" : `${daysAgo}d ago`;

    const companyName = job?.company?.companyName || "Company";
    const companyInitials = companyName
        .split(" ")
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() || "")
        .join("");

    const experienceDisplay =
        job?.experienceText ||
        (job?.experienceLevel !== undefined && job?.experienceLevel !== null
            ? job.experienceLevel === 0
                ? "Fresher (0 yrs)"
                : `${job.experienceLevel} yrs`
            : null);

    const salaryDisplay =
        job?.salaryText ||
        (job?.salary !== undefined && job?.salary !== null ? `₹${job.salary} LPA` : "Not disclosed");

    const openDetails = () => {
        navigate(`/description/${encodeURIComponent(job._id)}`, { state: { job } });
    };

    return (
        <div className='p-5 rounded-md shadow-xl bg-white border border-gray-100 hover:scale-[1.02] transition-all duration-300 h-full flex flex-col justify-between'>
            <div>
                <div className='flex justify-between items-center gap-2'>
                    <span className='text-xs text-gray-500 flex items-center gap-1'>
                        <Clock className='h-3.5 w-3.5' />
                        {postedLabel}
                    </span>
                    <Badge
                        variant="outline"
                        className={
                            job?.isExternal
                                ? "text-xs border-blue-200 bg-blue-50 text-blue-700 font-medium max-w-[170px] truncate"
                                : "text-xs border-purple-200 bg-purple-50 text-[#6A38C2] font-medium"
                        }
                        title={job?.source || (job?.isExternal ? "External Job" : "Platform Job")}
                    >
                        {job?.isExternal ? (job?.source || "External") : "Platform Job"}
                    </Badge>
                </div>

                <div className='flex gap-3 items-center my-3'>
                    <div className='p-1 border border-gray-200 rounded-md shrink-0 bg-white'>
                        <Avatar className="h-10 w-10">
                            <AvatarImage src={job?.company?.logo || undefined} alt={companyName} />
                            <AvatarFallback className="bg-purple-100 text-[#6A38C2] font-bold text-xs">
                                {companyInitials || "JP"}
                            </AvatarFallback>
                        </Avatar>
                    </div>
                    <div className='min-w-0'>
                        <h2 className='font-semibold text-base md:text-lg truncate' title={companyName}>
                            {companyName}
                        </h2>
                        <p className='text-xs text-gray-600 flex items-center gap-1 truncate' title={job?.location || "India"}>
                            <MapPin className='h-3.5 w-3.5 shrink-0 text-gray-400' />
                            <span className='truncate'>{job?.location || "India"}</span>
                        </p>
                    </div>
                </div>

                <div>
                    <h1
                        onClick={openDetails}
                        className='font-bold text-lg my-1.5 line-clamp-2 cursor-pointer hover:text-[#6A38C2] transition-colors'
                        title={job?.title}
                    >
                        {job?.title}
                    </h1>
                    <p className='text-sm text-gray-600 line-clamp-3'>
                        {job?.description || "No description provided."}
                    </p>
                </div>

                <div className='flex flex-wrap items-center gap-2 mt-4'>
                    {job?.jobType && (
                        <Badge className="text-[#F83002] font-semibold bg-orange-50" variant="ghost">
                            <Briefcase className='h-3 w-3 mr-1' />
                            {job.jobType}
                        </Badge>
                    )}
                    {job?.workMode && (
                        <Badge className="text-emerald-700 font-semibold bg-emerald-50" variant="ghost">
                            <Globe className='h-3 w-3 mr-1' />
                            {job.workMode}
                        </Badge>
                    )}
                    {experienceDisplay && (
                        <Badge className="text-blue-700 font-semibold bg-blue-50" variant="ghost">
                            {experienceDisplay}
                        </Badge>
                    )}
                    <Badge className="text-[#7209b7] font-semibold bg-purple-50" variant="ghost">
                        {salaryDisplay}
                    </Badge>
                    {!job?.isExternal && job?.position && (
                        <Badge className="text-gray-700 font-semibold bg-gray-100" variant="ghost">
                            {job.position} {job.position === 1 ? "Position" : "Positions"}
                        </Badge>
                    )}
                </div>
            </div>

            <div className='flex items-center gap-3 mt-5 pt-3 border-t border-gray-100'>
                <Button
                    className="cursor-pointer flex-1"
                    onClick={openDetails}
                    variant="outline"
                >
                    Details
                </Button>
                {job?.isExternal && job?.applyUrl ? (
                    <Button asChild className="bg-[#7209b7] hover:bg-[#5f08ad] cursor-pointer flex-1">
                        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
                            Apply
                            <ExternalLink className='h-3.5 w-3.5 ml-1.5' />
                        </a>
                    </Button>
                ) : (
                    <Button
                        className="bg-[#7209b7] hover:bg-[#5f08ad] cursor-pointer flex-1"
                        onClick={openDetails}
                    >
                        Apply Now
                    </Button>
                )}
            </div>
        </div>
    );
};

export default Job;
