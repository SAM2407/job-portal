import React from 'react'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from './ui/carousel'
import { Button } from './ui/button'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { resetJobFilters, setJobFilters } from '@/redux/jobSlice'
import { motion } from "framer-motion"

const categories = [
    { label: "Software Developer", keyword: "Software Developer" },
    { label: "Frontend Developer", keyword: "Frontend Developer" },
    { label: "Backend Developer", keyword: "Backend Developer" },
    { label: "Full Stack Developer", keyword: "Full Stack Developer" },
    { label: "Java Developer", keyword: "Java Developer" },
    { label: "Python Developer", keyword: "Python Developer" },
    { label: "Data Analyst", keyword: "Data Analyst" },
    { label: "AI/ML Engineer", keyword: "AI ML Engineer" },
    { label: "Software Engineer", keyword: "Software Engineer" },
    { label: "Freshers & Internships", keyword: "Software Developer", experienceLevel: "fresher", employmentType: "internship" },
    { label: "DevOps Engineer", keyword: "DevOps Engineer" },
];

function CategoryCarousel() {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const searchJobHandler = (cat) => {
        dispatch(resetJobFilters());
        dispatch(setJobFilters({
            keyword: cat.keyword,
            experienceLevel: cat.experienceLevel || "all",
            employmentType: cat.employmentType || "all",
        }));
        navigate("/browse");
    };

    return (
        <motion.div
            initial={{ opacity: 0.2, y: 100 }}
            transition={{ duration: 1 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{}}
            className='px-12'
        >
            <Carousel className="w-full max-sm:max-w-[234px] sm:max-w-2xl mx-auto my-10">
                <CarouselContent>
                    {categories.map((cat, index) => (
                        <CarouselItem key={index} className="basis-auto">
                            <Button
                                onClick={() => searchJobHandler(cat)}
                                variant="outline"
                                className="rounded-full cursor-pointer hover:scale-105 duration-300 transition-all whitespace-nowrap"
                            >
                                {cat.label}
                            </Button>
                        </CarouselItem>
                    ))}
                </CarouselContent>
                <CarouselPrevious />
                <CarouselNext />
            </Carousel>
        </motion.div>
    )
}

export default CategoryCarousel
