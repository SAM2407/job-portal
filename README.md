# Job Portal

A full-stack MERN job portal for students and recruiters. Candidates can browse jobs, view opportunities, apply for positions, and track applications. Recruiters can manage companies and job postings and review applicants.

The application has a React/Vite frontend and an Express/MongoDB backend, with JWT authentication, cookie-based sessions, Cloudinary file uploads, Redux state management, and optional external job providers.

## Features

- Student and recruiter role-based access
- Registration, login, logout, and profile management
- Job search and job detail pages
- Job applications and application status tracking
- Company registration and profile management
- Recruiter job posting and applicant management
- External job listings through JSearch, Adzuna, Himalayas, or Remotive
- Image, logo, and resume uploads through Cloudinary

## Tech Stack

**Frontend**

- React 19
- Vite
- React Router
- Redux Toolkit and Redux Persist
- Axios
- Tailwind CSS 4
- shadcn/ui and Radix UI
- Framer Motion

**Backend**

- Node.js
- Express
- MongoDB and Mongoose
- JWT and bcrypt
- Cookie Parser
- Multer and Cloudinary

## Project Structure

```text
job-portal/
└── job-portal-main/
    ├── Client/                 # React frontend
    │   └── src/
    │       ├── components/     # Pages and reusable UI
    │       ├── hooks/         # API and data hooks
    │       ├── redux/         # Redux store and slices
    │       └── utils/         # API endpoint configuration
    └── Server/                 # Express API
        ├── controllers/
        ├── middlewares/
        ├── models/
        ├── routes/
        ├── services/
        └── utils/
```

## Prerequisites

- Node.js 18 or newer
- npm
- A MongoDB database
- A Cloudinary account for uploads
- Optional: JSearch/RapidAPI or Adzuna credentials for external job listings

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/SAM2407/job-portal.git
cd job-portal/job-portal-main
```

### 2. Configure the backend

Create `Server/.env` using `Server/.env.example` as a reference:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/jobportal
PORT=8000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
SECRET_KEY=replace_with_a_long_random_secret

CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_SECRET_KEY=your_cloudinary_secret_key
CLOUDINARY_NAME=your_cloudinary_cloud_name

JOB_API_PROVIDER=auto
RAPIDAPI_KEY=
JSEARCH_API_HOST=jsearch.p.rapidapi.com
ADZUNA_APP_ID=
ADZUNA_APP_KEY=
ADZUNA_COUNTRY=in
```

Do not commit `.env` or any real credentials.

### 3. Configure the frontend

Create `Client/.env`:

```env
VITE_BACKEND_URL=http://localhost:8000
```

### 4. Install dependencies

Open two terminals in `job-portal-main`.

Backend:

```bash
cd Server
npm install
```

Frontend:

```bash
cd Client
npm install
```

## Running Locally

Start the backend:

```bash
cd Server
npm run dev
```

The API will be available at `http://localhost:8000`.

Start the frontend in a separate terminal:

```bash
cd Client
npm run dev
```

Open `http://localhost:5173`.

## Available Scripts

### Client

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build the production frontend |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

### Server

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with Nodemon |

## API Routes

| Area | Base route |
| --- | --- |
| Users | `/api/v1/user` |
| Companies | `/api/v1/company` |
| Jobs | `/api/v1/job` |
| Applications | `/api/v1/application` |

The server health check is available at `/`.

## Production Configuration

Set `FRONTEND_URL` to the deployed frontend origin and configure the frontend with:

```env
VITE_BACKEND_URL=https://your-api-domain.example
```

Allow the deployed frontend origin in the backend CORS configuration. Configure MongoDB network access and keep all secrets outside source control.

## External Job Providers

Set `JOB_API_PROVIDER` to control provider selection:

- `auto`: use configured providers, with free fallback providers
- `jsearch`: use JSearch through RapidAPI
- `adzuna`: use Adzuna
- `himalayas`: use Himalayas
- `remotive`: use Remotive

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make your changes and run the relevant checks.
4. Open a pull request with a clear summary and testing details.

## License

No license is currently specified for this project.
