import React, { useEffect, useState } from 'react'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import axios from 'axios'
import { APPLICANT_API_END_POINT, JOB_API_END_POINT } from '@/utils/constant'
import { setSingleJob } from '@/redux/jobSlice'
import { toast } from 'sonner'
import Navbar from './shared/Navbar'
import Footer from './shared/Footer'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { ArrowLeft, ExternalLink, MapPin } from 'lucide-react'

const JobDescription = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const routeLocation = useLocation();
    const params = useParams();
    const jobId = decodeURIComponent(params.id || "");

    const { singleJob, allJobs } = useSelector(state => state.job);
    const { user } = useSelector(state => state.auth);

    const [loading, setLoading] = useState(false);
    const [fetchError, setFetchError] = useState(null);
    const [isApplied, setIsApplied] = useState(false);

    const isExternalJob = Boolean(singleJob?.isExternal) || jobId.startsWith("ext_");

    const applyJobHandler = async () => {
        if (isExternalJob) {
            if (singleJob?.applyUrl) {
                window.open(singleJob.applyUrl, "_blank", "noopener,noreferrer");
            }
            return;
        }

        try {
            const response = await axios.post(`${APPLICANT_API_END_POINT}/apply/${jobId}`, {}, {
                withCredentials: true
            });

            if (response.data.success) {
                setIsApplied(true);
                const existingApps = Array.isArray(singleJob?.applications) ? singleJob.applications : [];
                const updatedSingleJob = {
                    ...singleJob,
                    applications: [...existingApps, { applicant: user?._id }]
                };
                dispatch(setSingleJob(updatedSingleJob));
                toast.success(response.data.message);
            }
        } catch (error) {
            console.log(error);
            toast.error(error?.response?.data?.message || "Failed to apply for this job");
        }
    };

    useEffect(() => {
        const stateJob = routeLocation.state?.job;
        if (stateJob && stateJob._id === jobId) {
            dispatch(setSingleJob(stateJob));
            setFetchError(null);
            if (!stateJob.isExternal && Array.isArray(stateJob.applications)) {
                setIsApplied(stateJob.applications.some(app => app.applicant === user?._id));
            }
            return;
        }

        const cachedInStore = allJobs.find((j) => j._id === jobId);
        if (cachedInStore && cachedInStore.isExternal) {
            dispatch(setSingleJob(cachedInStore));
            setFetchError(null);
            return;
        }

        const fetchSingleJobDescription = async () => {
            try {
                setLoading(true);
                setFetchError(null);
                const endpoint = jobId.startsWith("ext_")
                    ? `${JOB_API_END_POINT}/external/${encodeURIComponent(jobId)}`
                    : `${JOB_API_END_POINT}/get/${encodeURIComponent(jobId)}`;

                const response = await axios.get(endpoint, {
                    withCredentials: true
                });
                if (response.data.success) {
                    const fetchedJob = response.data.job;
                    dispatch(setSingleJob(fetchedJob));
                    if (!fetchedJob.isExternal && Array.isArray(fetchedJob.applications)) {
                        setIsApplied(fetchedJob.applications.some(application => application.applicant === user?._id));
                    }
                }
            } catch (error) {
                console.error(error);
                setFetchError(error?.response?.data?.message || "Unable to load job details.");
            } finally {
                setLoading(false);
            }
        };

        fetchSingleJobDescription();
    }, [jobId, dispatch, user?._id]);

    const companyName = singleJob?.company?.companyName || "Company";
    const companyInitials = companyName
        .split(" ")
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || "")
        .join("");

    const salaryDisplay =
        singleJob?.salaryText ||
        (singleJob?.salary !== undefined && singleJob?.salary !== null ? `₹${singleJob.salary} LPA` : "Not disclosed");

    const experienceDisplay =
        singleJob?.experienceText ||
        (singleJob?.experienceLevel !== undefined && singleJob?.experienceLevel !== null
            ? singleJob.experienceLevel === 0
                ? "Fresher (0 yrs)"
                : `${singleJob.experienceLevel} yrs`
            : "Not specified");

    const postedDate = singleJob?.postedAt || singleJob?.createdAt;

    return (
        <div className='min-h-screen flex flex-col'>
            <Navbar />
            <div className='px-[6%] my-8 flex-1'>
                <Button
                    variant="ghost"
                    onClick={() => navigate(-1)}
                    className="mb-4 cursor-pointer pl-0 text-gray-600 hover:text-gray-900"
                >
                    <ArrowLeft className='h-4 w-4 mr-1.5' />
                    Back to Jobs
                </Button>

                {loading ? (
                    <div className='p-6 border border-gray-200 rounded-lg bg-white animate-pulse space-y-4'>
                        <div className='h-7 w-1/2 bg-gray-200 rounded' />
                        <div className='h-4 w-1/3 bg-gray-200 rounded' />
                        <div className='h-24 w-full bg-gray-200 rounded' />
                    </div>
                ) : fetchError ? (
                    <div className='p-6 border border-red-200 rounded-lg bg-red-50 text-red-700'>
                        {fetchError}
                    </div>
                ) : singleJob ? (
                    <div className='bg-white border border-gray-200 rounded-lg p-6 shadow-sm'>
                        <div className='flex flex-wrap items-start justify-between gap-4'>
                            <div className='flex items-start gap-4'>
                                <Avatar className="h-14 w-14 border border-gray-200 shrink-0">
                                    <AvatarImage src={singleJob?.company?.logo || undefined} alt={companyName} />
                                    <AvatarFallback className="bg-purple-100 text-[#6A38C2] font-bold">
                                        {companyInitials || "JP"}
                                    </AvatarFallback>
                                </Avatar>
                                <div>
                                    <h1 className='font-bold text-2xl'>{singleJob?.title}</h1>
                                    <p className='text-gray-700 font-medium mt-0.5 flex flex-wrap items-center gap-2'>
                                        <span>{companyName}</span>
                                        <span className='text-gray-400'>•</span>
                                        <span className='flex items-center gap-1 text-gray-600 text-sm'>
                                            <MapPin className='h-3.5 w-3.5' />
                                            {singleJob?.location || "India"}
                                        </span>
                                    </p>
                                    <div className='flex flex-wrap items-center gap-2 mt-3'>
                                        {singleJob?.jobType && (
                                            <Badge className="text-[#F83002] font-bold" variant="ghost">
                                                {singleJob.jobType}
                                            </Badge>
                                        )}
                                        {singleJob?.workMode && (
                                            <Badge className="text-emerald-700 font-bold" variant="ghost">
                                                {singleJob.workMode}
                                            </Badge>
                                        )}
                                        <Badge className="text-[#7209b7] font-bold" variant="ghost">
                                            {salaryDisplay}
                                        </Badge>
                                        {!isExternalJob && singleJob?.position && (
                                            <Badge className="text-blue-700 font-bold" variant="ghost">
                                                {singleJob.position} positions
                                            </Badge>
                                        )}
                                        <Badge
                                            variant="outline"
                                            className={isExternalJob ? "border-blue-200 bg-blue-50 text-blue-700" : "border-purple-200 bg-purple-50 text-[#6A38C2]"}
                                        >
                                            {singleJob?.source || (isExternalJob ? "External Job" : "Platform Job")}
                                        </Badge>
                                    </div>
                                </div>
                            </div>

                            {isExternalJob ? (
                                singleJob?.applyUrl ? (
                                    <Button asChild className='rounded-lg bg-[#7209b7] hover:bg-[#5f08ad] cursor-pointer'>
                                        <a href={singleJob.applyUrl} target="_blank" rel="noopener noreferrer">
                                            Apply on Company / Job Site
                                            <ExternalLink className='h-4 w-4 ml-2' />
                                        </a>
                                    </Button>
                                ) : null
                            ) : (
                                <Button
                                    onClick={isApplied ? null : applyJobHandler}
                                    disabled={isApplied}
                                    className={`rounded-lg ${isApplied ? 'bg-gray-600 cursor-not-allowed' : 'bg-[#7209b7] hover:bg-[#5f08ad] cursor-pointer'}`}
                                >
                                    {isApplied ? 'Already Applied' : 'Apply Now'}
                                </Button>
                            )}
                        </div>

                        <div>
                            <h2 className='border-b-2 border-b-gray-200 font-semibold text-lg py-4 mt-4'>Job Description</h2>
                        </div>

                        <div className='my-4 space-y-2.5 text-sm md:text-base'>
                            <p className='font-bold'>Role: <span className='pl-2 font-normal text-gray-800'>{singleJob?.title}</span></p>
                            <p className='font-bold'>Company: <span className='pl-2 font-normal text-gray-800'>{companyName}</span></p>
                            <p className='font-bold'>Location: <span className='pl-2 font-normal text-gray-800'>{singleJob?.location || "India"}</span></p>
                            <p className='font-bold'>Work Mode: <span className='pl-2 font-normal text-gray-800'>{singleJob?.workMode || "On-site"}</span></p>
                            <p className='font-bold'>Experience: <span className='pl-2 font-normal text-gray-800'>{experienceDisplay}</span></p>
                            <p className='font-bold'>Salary: <span className='pl-2 font-normal text-gray-800'>{salaryDisplay}</span></p>
                            {!isExternalJob && (
                                <p className='font-bold'>Total Applicants: <span className='pl-2 font-normal text-gray-800'>{singleJob?.applications?.length || 0}</span></p>
                            )}
                            <p className='font-bold'>
                                Posted Date:{' '}
                                <span className='pl-2 font-normal text-gray-800'>
                                    {postedDate ? String(postedDate).split("T")[0] : "Recent"}
                                </span>
                            </p>
                            <div className='pt-2'>
                                <p className='font-bold mb-1'>Description:</p>
                                <p className='font-normal text-gray-800 whitespace-pre-line leading-relaxed'>
                                    {singleJob?.description}
                                </p>
                            </div>
                            {Array.isArray(singleJob?.requirements) && singleJob.requirements.length > 0 && (
                                <div className='pt-2'>
                                    <p className='font-bold mb-2'>Requirements / Highlights:</p>
                                    <ul className='list-disc pl-6 space-y-1 text-gray-700'>
                                        {singleJob.requirements.map((req, idx) => (
                                            <li key={idx}>{req}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                ) : null}
            </div>
            <Footer />
        </div>
    )
}

export default JobDescription
