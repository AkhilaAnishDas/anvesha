# ANVESHA — AI Career Intelligence & Skill Analysis Ecosystem by Akhila

<p align="center">   <strong>Turning Career Data into Career Intelligence.</strong> </p>

<p align="center">   An AI-powered career intelligence platform that connects job requirements, candidate skills, and recruitment decisions through structured analysis and explainable AI. </p>


## 🔗 Project Links >>>

🚀 **Live Demo:** 🌐 [Explore ANVESHA](https://anvesha-plum.vercel.app/)

⚙️ **Backend Deployment:** [Render](https://anvesha-vtay.onrender.com)

📄 **Case Study Report:** [View Report](./Report-PDF_ANVESHA_Case_Study_49_Akhila_150096725016_Report.pdf)

🖼️ **PowerPointPresentation:** [View PPT](./PPT_ANVESHA_Case_Study_49_AKHILA_150096725016.pptx)

💻 **GitHub Repository:** [View Source Code](https://github.com/AkhilaAnishDas/anvesha)

🎥 **Project Demo Video:** [Download & Watch Demo](./anveshaaa.mp4)

👤 **Developer GitHub Profile:** [Akhila Anish Das](https://github.com/AkhilaAnishDas)


---


## Overview >>>

**ANVESHA** is an AI-powered career intelligence and skill analysis ecosystem designed to simplify the process of evaluating candidate profiles against job requirements.

The platform uses a multi-stage AI workflow to extract job requirements, analyse candidate resumes, identify matching and missing skills, calculate skill alignment, and generate structured skill-gap reports for human review.

Powered by **ZIVA AI**, its career companion, ANVESHA aims to support candidates in understanding their skill gaps while helping recruiters make more informed, evidence-based decisions.

**Case Study 49:** AI-Based Job Description to Candidate Skill Analysis Workflow.

---

## Key Features >>>

### 1. AI-Powered Job Description Analysis

- Extracts required and preferred skills from job descriptions.
- Identifies role requirements and experience expectations.
- Processes information from uploaded documents.

### 2. Intelligent Resume Analysis

- Extracts candidate information and technical skills.
- Identifies relevant experience and qualifications.
- Supports PDF, DOCX, TXT, and image uploads.
- Includes an 8 MB file upload limit.

### 3. Skill Matching & Gap Analysis

- Compares candidate skills against job requirements.
- Identifies matched, missing, and relevant skills.
- Calculates a weighted skill-match score.
- Provides structured skill-gap insights.

### 4. ZIVA AI Career Companion

- AI-powered career guidance assistant.
- Helps candidates understand their skill gaps.
- Provides resume-related suggestions.
- Supports English, Hindi, and Hinglish interactions.
- Offers voice-related interaction features.

### 5. Recruiter Hub

- Recruitment and job-posting workspace.
- Candidate comparison.
- Job description management.
- Structured candidate evaluation.

### 6. Jobs & Career Guidance

- Explore real-world job opportunities.
- Search and filter job listings.
- Save interesting job opportunities.
- Explore location-based job information.

### 7. Reports & Documentation

- Generates structured skill analysis reports.
- Supports PDF report generation.
- Provides report review and management.
- Supports JSON report downloads.

### 8. Workflow Visualization

Visualizes the multi-stage AI processing pipeline:

1. Multi-format input ingestion.
2. Job description requirement extraction.
3. Resume intelligence.
4. Skill matching and gap analysis.
5. Formula and schema validation.
6. Persistent storage and PDF export.
7. Mandatory human review.
8. ZIVA AI career guidance.

### 9. Prompt Engineering Lab

- Demonstrates structured AI prompting.
- Includes job description extraction prompts.
- Includes resume intelligence prompts.
- Includes skill-gap comparison prompts.
- Supports prompt testing and comparison.

### 10. Testing & Administration

- Dedicated testing module.
- Administrative and support settings.
- Authentication and application configuration.
- Light and dark theme support.

---

## How ANVESHA Works >>>

ANVESHA follows a structured, multi-stage AI workflow.

```text
       JOB DESCRIPTION
              |
              v
     JD REQUIREMENT EXTRACTION
              |
              v
        CANDIDATE RESUME
              |
              v
       RESUME INTELLIGENCE
              |
              v
       SKILL MATCHING ENGINE
              |
              v
        SKILL-GAP ANALYSIS
              |
              v
       MATCH SCORE & REPORT
              |
              v
         HUMAN REVIEW
              |
              v
       ZIVA AI CAREER GUIDANCE
```

The system is designed to make AI-assisted evaluation structured, explainable, and subject to human oversight.

---

## Technology Stack >>>

| Category            | Technologies                                                 |
| ------------------- | ------------------------------------------------------------ |
| Frontend            | React 19, TypeScript                                         |
| Build Tool          | Vite                                                         |
| Styling             | Tailwind CSS 4                                               |
| Backend             | Node.js, Express                                             |
| AI Integration      | Google Gemini API                                            |
| Authentication      | Firebase Authentication, application authentication services |
| Database / Storage  | Firebase integration and local JSON storage                  |
| PDF Generation      | jsPDF                                                        |
| Document Processing | Mammoth, Multer                                              |
| Animations          | Motion                                                       |
| Icons               | Lucide React                                                 |
| Language            | TypeScript, JavaScript                                       |

---

## Project Structure >>>

```text
ANVESHA/
│
├── public/
│   └── anvesha-icon.png
│
├── server/
│   ├── ai.ts
│   ├── auth.ts
│   ├── env.ts
│   ├── integrations.ts
│   └── storage.ts
│
├── src/
│   ├── assets/
│   │   └── images/
│   │
│   ├── components/
│   │   ├── LandingPage.tsx
│   │   ├── AuthScreen.tsx
│   │   ├── DashboardPage.tsx
│   │   ├── SkillAnalysisPage.tsx
│   │   ├── RecruiterHubPage.tsx
│   │   ├── JobsAndGuidancePage.tsx
│   │   ├── ReportsPage.tsx
│   │   ├── WorkflowVisualizerPage.tsx
│   │   ├── PromptLabPage.tsx
│   │   ├── TestingModulePage.tsx
│   │   ├── ZivaWidget.tsx
│   │   └── AnveshaLogo.tsx
│   │
│   ├── context/
│   │   ├── AuthContext.tsx
│   │   └── ThemeContext.tsx
│   │
│   ├── lib/
│   │   ├── api.ts
│   │   ├── firebase.ts
│   │   ├── constants.ts
│   │   └── pdfGenerator.ts
│   │
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
│
├── index.html
├── server.ts
├── package.json
├── vite.config.ts
├── tsconfig.json
├── firestore.rules
├── firestore.rules.test.ts
├── .env.example
└── README.md
```

---

## Installation & Setup >>>

### Prerequisites

Make sure you have installed:

- Node.js 20+ (Node.js 22 LTS recommended).
- npm.
- A Google Gemini API key.

### Step 1: Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
```

Navigate into the project directory:

```bash
cd ANVESHA
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file in the root directory.

You can copy the example configuration:

```bash
cp .env.example .env
```

Add your Gemini API key:

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
APP_URL=http://localhost:3000
```

Get your API key from:

[https://aistudio.google.com/apikey](https://aistudio.google.com/apikey)

Additional integrations, such as email delivery, social authentication, WhatsApp, and telephony, can be configured using the optional variables in `.env.example`.

**Important:** Never upload your `.env` file or expose API keys in public repositories.

### Step 4: Start the Application

```bash
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

ANVESHA should now be running locally.

---

## Available Commands

| Command           | Description                       |
| ----------------- | --------------------------------- |
| `npm install`     | Install project dependencies      |
| `npm run dev`     | Start the development server      |
| `npm run build`   | Build the frontend for production |
| `npm run preview` | Preview the Vite production build |
| `npm run lint`    | Run TypeScript type checking      |
| `npm start`       | Start the production server       |

---

## AI Integration

ANVESHA integrates Google's Gemini API to support AI-powered processing.

The AI workflow is designed to handle:

- Job description requirement extraction.
- Resume information extraction.
- Candidate skill identification.
- Semantic skill matching.
- Skill-gap identification.
- Structured report generation.
- Career guidance through ZIVA AI.

AI-generated outputs should be reviewed by a human before being used in recruitment decisions.

---

## Human-Centred & Responsible AI

ANVESHA is designed as a decision-support platform rather than an autonomous hiring system.

Its approach emphasizes:

- Evidence-based skill evaluation.
- Transparent skill-match reporting.
- Human review of generated reports.
- Responsible use of AI-generated insights.
- Awareness of potential bias in automated analysis.
- Human oversight in recruitment decisions.

The platform is intended to assist recruiters and candidates, not replace human judgement.

---

## Future Enhancements

Potential future improvements include:

- Advanced resume parsing and validation.
- Expanded job-platform integrations.
- More detailed candidate ranking and comparison.
- Personalized AI learning roadmaps.
- Advanced interview simulation.
- Improved analytics dashboards.
- Multilingual career guidance.
- Enhanced reporting and recruitment analytics.

---

## Project Information

| Field             | Details                                                  |
| ----------------- | -------------------------------------------------------- |
| Project Name      | ANVESHA                                                  |
| Full Name         | AI Career Intelligence & Skill Analysis Ecosystem        |
| AI Companion      | ZIVA AI                                                  |
| Case Study        | 49                                                       |
| Student Name      | Akhila Anish Das                                         |
| Roll No           | 150096725016                                             |
| Cohort Name       | Larry Page 2025-2029                                     |
| Course Name       | B.Tech in Computer Science and Engineering               |
| Semester & Sprint | III  ,  II                                               |
| Project Domain    | Artificial Intelligence & Career Technology              |
| Application Type  | Full-Stack Web Application                               |
| Primary Objective | AI-Based Job Description to Candidate Skill-Gap Analysis |

---

## Acknowledgement

ANVESHA demonstrates how artificial intelligence, structured information extraction, semantic skill matching, and human oversight can work together to improve career intelligence and recruitment workflows.

**Built with the vision of making career opportunities more transparent, skill evaluation more structured, and recruitment more informed.**

<p align="center">
&#x20; <strong>ANVESHA × ZIVA AI </strong><br/>
&#x20; <em>Discover. Analyse. Compare. Grow.</em>
</p>

## Developed By >>>

**Linkedin Profile:** [Akhila Anish Das](https://www.linkedin.com/in/akhilaanishdas/)
