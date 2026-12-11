import React from 'react'

const JobCardSkeleton = () => {
    return (
        <div className='p-5 rounded-md shadow-md bg-white border border-gray-100 animate-pulse flex flex-col justify-between h-full'>
            <div>
                <div className='flex justify-between items-center'>
                    <div className='h-4 w-20 bg-gray-200 rounded' />
                    <div className='h-6 w-24 bg-gray-200 rounded-full' />
                </div>

                <div className='flex gap-3 items-center my-4'>
                    <div className='h-12 w-12 bg-gray-200 rounded-md shrink-0' />
                    <div className='space-y-2 flex-1'>
                        <div className='h-5 w-3/4 bg-gray-200 rounded' />
                        <div className='h-3 w-1/2 bg-gray-200 rounded' />
                    </div>
                </div>

                <div className='space-y-2 my-3'>
                    <div className='h-5 w-5/6 bg-gray-200 rounded' />
                    <div className='h-3 w-full bg-gray-200 rounded' />
                    <div className='h-3 w-11/12 bg-gray-200 rounded' />
                    <div className='h-3 w-2/3 bg-gray-200 rounded' />
                </div>

                <div className='flex flex-wrap gap-2 mt-4'>
                    <div className='h-6 w-20 bg-gray-200 rounded-full' />
                    <div className='h-6 w-20 bg-gray-200 rounded-full' />
                    <div className='h-6 w-24 bg-gray-200 rounded-full' />
                </div>
            </div>

            <div className='flex items-center gap-3 mt-5'>
                <div className='h-9 w-24 bg-gray-200 rounded-md' />
                <div className='h-9 w-28 bg-gray-200 rounded-md' />
            </div>
        </div>
    )
}

export default JobCardSkeleton
