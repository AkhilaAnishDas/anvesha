export const TECHNICAL_SKILLS = [
  'Python',
  'Java',
  'C++',
  'JavaScript',
  'TypeScript',
  'React',
  'HTML/CSS',
  'SQL',
  'Excel',
  'Power BI',
  'Tableau',
  'Flask',
  'FastAPI',
  'Machine Learning',
  'Artificial Intelligence',
  'Natural Language Processing',
  'Data Analysis',
  'Cloud Computing',
  'Cybersecurity',
  'UI/UX Design',
  'Git',
  'Docker'
];

export const PROFESSIONAL_SKILLS = [
  'Communication',
  'Leadership',
  'Problem Solving',
  'Teamwork',
  'Creativity',
  'Critical Thinking',
  'Project Management',
  'Presentation Skills'
];

export const INDIAN_CITIES = [
  'Bengaluru, Karnataka',
  'Hyderabad, Telangana',
  'Mumbai, Maharashtra',
  'Pune, Maharashtra',
  'Chennai, Tamil Nadu',
  'New Delhi, Delhi NCR',
  'Gurugram, Haryana',
  'Noida, Uttar Pradesh',
  'Kolkata, West Bengal',
  'Ahmedabad, Gujarat',
  'Jaipur, Rajasthan',
  'Kochi, Kerala',
  'Indore, Madhya Pradesh',
  'Chandigarh, Punjab',
  'Bhubaneswar, Odisha',
  'Coimbatore, Tamil Nadu',
  'Lucknow, Uttar Pradesh',
  'Visakhapatnam, Andhra Pradesh',
  'Nagpur, Maharashtra',
  'Surat, Gujarat'
];

export const HIGHEST_EDUCATION_OPTIONS = [
  '10th',
  '12th',
  'Diploma',
  'ITI',
  'Undergraduate',
  'Postgraduate',
  'Doctorate',
  'Other'
];

export const DEGREE_OPTIONS = [
  'B.Tech',
  'B.E.',
  'BCA',
  'B.Sc',
  'B.Com',
  'BA',
  'MBA',
  'MCA',
  'M.Tech',
  'M.Sc',
  'Other'
];

export const SPECIALISATION_OPTIONS = [
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence',
  'Machine Learning',
  'Data Science',
  'Electronics & Communication',
  'Mechanical',
  'Civil',
  'Commerce',
  'Management',
  'Other'
];

export const CASE_STUDY_49_SAMPLE_JD = {
  jobTitle: 'Data Analyst',
  requiredSkills: ['Python', 'SQL', 'Excel', 'Power BI', 'Communication'],
  preferredSkills: ['Tableau', 'Git'],
  experienceRequired: 2,
  educationRequired: 'B.Tech / B.Sc / BCA / Quantitative Graduate',
  rawText: `Job Title: Data Analyst
Organisation: Enterprise Analytics Division (Case Study 49 Evaluation Benchmark)
Location: Bengaluru, Karnataka, India (Hybrid)
Required Technical Skills: Python, SQL, Excel, Power BI
Required Soft Skills: Communication
Preferred Skills: Tableau, Git
Minimum Experience Required: 2 years
Education: Bachelor's degree in Computer Science, Data Science, Mathematics, or equivalent analytical experience.
Responsibilities:
- Extract and transform business datasets using SQL and Python.
- Build interactive KPI dashboards in Power BI and Excel.
- Communicate analytical findings clearly to stakeholders.`
};

export interface SampleCandidateProfile {
  id: string;
  name: string;
  scenarioTitle: string;
  expectedOutcome: string;
  expectedMissing: string[];
  experienceYears: number;
  resumeText: string;
}

export const CASE_STUDY_49_CANDIDATES: SampleCandidateProfile[] = [
  {
    id: 'benchmark-01-aarav',
    name: 'Aarav Sharma',
    scenarioTitle: 'Test Case 1: Complete Skill Match',
    expectedOutcome: 'All 5 required skills matched (Python, SQL, Excel, Power BI, Communication); 3 yrs exceeds 2 yr requirement.',
    expectedMissing: [],
    experienceYears: 3,
    resumeText: `Name: Aarav Sharma
Location: Bengaluru, Karnataka, India
Education: B.Tech in Computer Science & Engineering, 2022
Experience: Data Analyst at Enterprise Analytics Team (3 years)
Technical Skills: Python, SQL, Microsoft Excel, Power BI, Git
Soft Skills: Communication, Stakeholder Presentation
Work Summary:
- Built automated daily revenue dashboards using Power BI and SQL queries for 4 regional teams.
- Wrote Python (Pandas) data cleaning pipelines and advanced Excel financial pivot models.
- Led weekly KPI insight presentations with product and finance leadership.`
  },
  {
    id: 'benchmark-02-priya',
    name: 'Priya Nair',
    scenarioTitle: 'Test Case 2: Missing Technical Skill',
    expectedOutcome: 'Python, SQL, Excel, Communication matched; Power BI identified as missing skill gap; 2 yrs meets experience.',
    expectedMissing: ['Power BI'],
    experienceYears: 2,
    resumeText: `Name: Priya Nair
Location: Kochi, Kerala, India
Education: B.Sc in Statistics & Computing, 2023
Experience: Junior Operations Analyst (2 years)
Technical Skills: Python, SQL, Excel
Soft Skills: Communication, Analytical Writing
Work Summary:
- Analysed customer retention cohorts in Python and SQL across 1.2M records.
- Maintained automated Excel reporting workbooks and presented monthly operational summaries.`
  },
  {
    id: 'benchmark-03-rahul',
    name: 'Rahul Verma',
    scenarioTitle: 'Test Case 3: Different Domain / Multiple Gaps',
    expectedOutcome: 'Most required Data Analyst skills missing; Java, C++, HTML listed as additional skills; 1 yr experience (1 yr gap).',
    expectedMissing: ['Python', 'SQL', 'Excel', 'Power BI', 'Communication'],
    experienceYears: 1,
    resumeText: `Name: Rahul Verma
Location: Jaipur, Rajasthan, India
Education: BCA, 2024
Experience: Associate Web Trainee (1 year)
Technical Skills: Java, C++, HTML, CSS
Projects:
- Campus Library Portal built with Java and HTML/CSS templates.
- Data Structures practice suite in C++.`
  },
  {
    id: 'benchmark-04-sneha',
    name: 'Sneha Kulkarni',
    scenarioTitle: 'Test Case 4: Additional Skills + Unstated Soft Skill',
    expectedOutcome: 'Technical skills Python, SQL, Excel, Power BI matched; Tableau flagged as Additional/Preferred; Communication NOT demonstrated in text (must not be hallucinated!).',
    expectedMissing: ['Communication'],
    experienceYears: 4,
    resumeText: `Name: Sneha Kulkarni
Location: Pune, Maharashtra, India
Education: M.Sc Data Science, 2021
Experience: Senior BI Specialist (4 years)
Technical Skills: Python, SQL, Excel, Power BI, Tableau
Work Summary:
- Designed enterprise ETL SQL procedures and executive dashboards in Power BI and Tableau.
- Built Python forecasting scripts and Excel variance calculators.`
  },
  {
    id: 'benchmark-05-rohan',
    name: 'Rohan Deshmukh',
    scenarioTitle: 'Test Case 5: Experience Below Requirement + Missing SQL',
    expectedOutcome: 'Python, Excel, Power BI, Communication matched; SQL missing; 1 yr experience vs 2 yr requirement (-1 yr gap).',
    expectedMissing: ['SQL'],
    experienceYears: 1,
    resumeText: `Name: Rohan Deshmukh
Location: Nagpur, Maharashtra, India
Education: B.E. Information Technology, 2024
Experience: Business Intelligence Intern & Analyst (1 year)
Technical Skills: Python, Excel, Power BI
Soft Skills: Communication, Client Briefing
Work Summary:
- Built Power BI sales trackers from Excel exports and Python CSV automation scripts.
- Facilitated weekly stakeholder briefings to explain chart insights.`
  }
];
