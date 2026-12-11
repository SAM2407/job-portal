import React from 'react'
import { RadioGroup, RadioGroupItem } from './ui/radio-group'
import { Label } from './ui/label'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { useDispatch, useSelector } from 'react-redux'
import { resetJobFilters, setJobFilters } from '@/redux/jobSlice'
import { RotateCcw } from 'lucide-react'

const LOCATION_OPTIONS = [
    { label: "All India", value: "" },
    { label: "Bengaluru", value: "Bengaluru" },
    { label: "Delhi NCR", value: "Delhi NCR" },
    { label: "Mumbai", value: "Mumbai" },
    { label: "Hyderabad", value: "Hyderabad" },
    { label: "Pune", value: "Pune" },
    { label: "Chennai", value: "Chennai" },
];

const ROLE_OPTIONS = [
    { label: "All Roles", value: "" },
    { label: "Software Developer", value: "Software Developer" },
    { label: "Frontend Developer", value: "Frontend Developer" },
    { label: "Backend Developer", value: "Backend Developer" },
    { label: "Full Stack Developer", value: "Full Stack Developer" },
    { label: "Java Developer", value: "Java Developer" },
    { label: "Python Developer", value: "Python Developer" },
    { label: "Data Analyst", value: "Data Analyst" },
    { label: "AI/ML Engineer", value: "AI/ML Engineer" },
];

const EMPLOYMENT_OPTIONS = [
    { label: "All Types", value: "all" },
    { label: "Full-time", value: "fulltime" },
    { label: "Part-time", value: "parttime" },
    { label: "Internship", value: "internship" },
    { label: "Contract", value: "contract" },
];

const EXPERIENCE_OPTIONS = [
    { label: "All Levels", value: "all" },
    { label: "Fresher", value: "fresher" },
    { label: "0 - 1 yrs", value: "0-1" },
    { label: "1 - 3 yrs", value: "1-3" },
    { label: "3 - 5 yrs", value: "3-5" },
    { label: "5+ yrs", value: "5+" },
];

const WORK_MODE_OPTIONS = [
    { label: "All Modes", value: "all" },
    { label: "Remote", value: "remote" },
    { label: "Hybrid", value: "hybrid" },
    { label: "On-site", value: "onsite" },
];

const SALARY_OPTIONS = [
    { label: "Any Salary", value: "all" },
    { label: "0 - 6 LPA", value: "0-6" },
    { label: "6 - 10 LPA", value: "6-10" },
    { label: "10 - 20 LPA", value: "10-20" },
    { label: "20+ LPA", value: "20+" },
];

const SOURCE_OPTIONS = [
    { label: "All Sources", value: "all" },
    { label: "External Jobs", value: "external" },
    { label: "Platform (Internal)", value: "internal" },
];

const FilterSection = ({ title, groupKey, options, value, onChange }) => (
    <div className='mt-4'>
        <h2 className='font-semibold text-sm text-gray-800 mb-2'>{title}</h2>
        <RadioGroup value={value} onValueChange={onChange}>
            {options.map((item) => {
                const itemId = `filter-${groupKey}-${item.value || "all"}`;
                return (
                    <div className='flex items-center space-x-2 my-1.5' key={itemId}>
                        <RadioGroupItem value={item.value} id={itemId} />
                        <Label className="text-sm font-normal text-gray-700 cursor-pointer" htmlFor={itemId}>
                            {item.label}
                        </Label>
                    </div>
                );
            })}
        </RadioGroup>
    </div>
);

const FilterCard = () => {
    const dispatch = useDispatch();
    const { filters } = useSelector((store) => store.job);

    const hasActiveFilters =
        Boolean(filters.keyword) ||
        Boolean(filters.location) ||
        filters.employmentType !== "all" ||
        filters.experienceLevel !== "all" ||
        filters.workMode !== "all" ||
        filters.salaryRange !== "all" ||
        filters.source !== "all";

    return (
        <div className='w-full bg-white p-4 rounded-md border border-gray-100 shadow-sm'>
            <div className='flex items-center justify-between gap-2'>
                <h1 className='font-bold text-lg'>Filter Jobs</h1>
                {hasActiveFilters && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => dispatch(resetJobFilters())}
                        className="text-xs text-[#6A38C2] hover:text-[#5b30a6] px-2 cursor-pointer"
                    >
                        <RotateCcw className='h-3.5 w-3.5 mr-1' />
                        Reset
                    </Button>
                )}
            </div>
            <hr className='mt-3' />

            <div className='mt-3'>
                <Label htmlFor="filter-location-input" className='font-semibold text-sm text-gray-800'>
                    City / Location
                </Label>
                <Input
                    id="filter-location-input"
                    type="text"
                    placeholder="e.g. Bengaluru, Pune"
                    value={filters.location}
                    onChange={(e) => dispatch(setJobFilters({ location: e.target.value }))}
                    className="mt-1.5 h-8 text-sm"
                />
            </div>

            <FilterSection
                title="Popular Locations"
                groupKey="location"
                options={LOCATION_OPTIONS}
                value={LOCATION_OPTIONS.some((o) => o.value === filters.location) ? filters.location : ""}
                onChange={(val) => dispatch(setJobFilters({ location: val }))}
            />

            <FilterSection
                title="Role / Category"
                groupKey="role"
                options={ROLE_OPTIONS}
                value={ROLE_OPTIONS.some((o) => o.value === filters.keyword) ? filters.keyword : ""}
                onChange={(val) => dispatch(setJobFilters({ keyword: val }))}
            />

            <FilterSection
                title="Employment Type"
                groupKey="employment"
                options={EMPLOYMENT_OPTIONS}
                value={filters.employmentType}
                onChange={(val) => dispatch(setJobFilters({ employmentType: val }))}
            />

            <FilterSection
                title="Experience Level"
                groupKey="experience"
                options={EXPERIENCE_OPTIONS}
                value={filters.experienceLevel}
                onChange={(val) => dispatch(setJobFilters({ experienceLevel: val }))}
            />

            <FilterSection
                title="Work Mode"
                groupKey="workmode"
                options={WORK_MODE_OPTIONS}
                value={filters.workMode}
                onChange={(val) => dispatch(setJobFilters({ workMode: val }))}
            />

            <FilterSection
                title="Salary"
                groupKey="salary"
                options={SALARY_OPTIONS}
                value={filters.salaryRange}
                onChange={(val) => dispatch(setJobFilters({ salaryRange: val }))}
            />

            <FilterSection
                title="Job Source"
                groupKey="source"
                options={SOURCE_OPTIONS}
                value={filters.source}
                onChange={(val) => dispatch(setJobFilters({ source: val }))}
            />
        </div>
    )
}

export default FilterCard
