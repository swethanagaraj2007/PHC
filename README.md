# Primary Healthcare Management and Patient Continuity System

A practical web application designed for **Primary Health Centres (PHC)** to maintain organized, multi-visit patient records, support clinical continuity across consultations, track follow-up compliance, and record diagnostic investigations.

---

## 1. Project Purpose

In a Primary Health Centre, patients often visit without carrying old prescriptions or lab reports and may forget prior diagnoses, allergies, or medication reactions. This system organizes:

- **Patient Profiles & Continuity Alerts**: Persistent demographics, known medication allergies, chronic conditions, and primary doctor assignment.
- **OPD Queue Workflow**: Front-desk check-in (Admin) -> Intake Vitals (Nurse) -> Consultation & Prescriptions (Doctor).
- **Longitudinal Patient Chart**: Multi-visit history, diagnosis history, multi-medicine prescriptions, vital-sign trend comparison, and chronological timeline.
- **Follow-Up & Outreach Tracking**: Dedicated follow-up schedule with overdue/due-today/upcoming buckets, Nurse outreach attempt logging, Doctor rescheduling/cancellation, and explicit return-visit confirmation.
- **Laboratory / Investigation Records**: Doctor-requested PHC or External lab tests, result recording with normal/abnormal/critical flags, and Doctor review notes.
- **Role-Based Access Control (RBAC)**:
  - **Admin**: Reception, registration, appointments, queue check-in, doctor & staff management (no access to clinical consultation notes, diagnoses, prescriptions, or lab notes).
  - **Nurse**: Intake vitals, follow-up outreach & return-visit confirmation, investigation result entry (no access to doctor clinical notes, prescriptions, or AI briefs).
  - **Doctor**: Full longitudinal patient history, consultation completion, prescriptions, follow-up management, investigation review, structured continuity briefs, and PDF exports.

---

## 2. Technology Stack (Simple & Practical)

| Layer | Technology | Why It Is Used |
|---|---|---|
| **Backend (Primary)** | Java 17 + Spring Boot 3 (`backend/`) | Industry-standard REST API with clear Controller -> Service -> Repository structure, JWT authentication, and Spring Security RBAC. |
| **Database** | MySQL 8+ (with H2 for standalone backend tests) | Relational schema for patients, visits, vitals, prescriptions, follow-ups, outreach attempts, and investigations. |
| **Frontend** | React 19 + Plain JavaScript (`.jsx`/`.js`) + Bootstrap 5 + Vite (`frontend/`) | Simple, maintainable React UI without TypeScript overhead, styled with Bootstrap 5 and light custom CSS (`src/index.css`). |
| **Optional Preview Runtime** | Express + Vite Middleware (`server.ts`) | Used **only** inside cloud preview sandboxes or Node API smoke tests when JDK/MySQL are unavailable; **not required** for normal local execution. |

---

## 3. Clean Project Structure

```text
.
├── backend/                          # Primary Java 17 + Spring Boot + MySQL backend
│   ├── mvnw, mvnw.cmd, .mvn/         # Maven wrapper
│   ├── pom.xml                       # Maven build & dependencies (MySQL + H2 test scope)
│   ├── .env.example                  # Safe example backend environment variables
│   └── src/
│       ├── main/java/com/swetha/phc_ai_companion/
│       │   ├── controller/           # REST API endpoints (/api/*)
│       │   ├── service/              # Business logic, RBAC masking, PDF export
│       │   ├── repository/           # Spring Data JPA repositories
│       │   ├── entity/               # JPA entities & foreign-key relationships
│       │   ├── dto/                  # Request/response records
│       │   ├── security/             # JWT service & authentication filter
│       │   ├── config/               # SecurityConfig RBAC & DataInitializer
│       │   ├── exception/            # GlobalExceptionHandler (400/403/404/409)
│       │   └── ai/                   # Structured continuity brief controller/service
│       ├── main/resources/
│       │   └── application.properties
│       └── test/                     # JUnit 5 / MockMvc integration tests (H2)
├── frontend/                         # React + Plain JavaScript + Bootstrap 5 frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts                # Proxies /api -> http://localhost:8080 (Spring Boot)
│   ├── public/favicon.svg            # PHC clinical icon
│   └── src/
│       ├── main.jsx                  # Loads Bootstrap 5 CSS + custom styles
│       ├── App.jsx
│       ├── index.css                 # Lightweight custom PHC styles
│       ├── layout/MainLayout.jsx     # Responsive Bootstrap sidebar/topbar shell
│       ├── pages/*.jsx               # Lazy-loaded clinical & operational pages
│       ├── routes/AppRoutes.jsx      # Protected routes & role guards
│       └── services/                 # Plain JS fetch API client & auth/clinical helpers
├── tests/                            # Node API & RBAC verification suite
├── server.ts                         # Optional preview mirror (not needed for Spring Boot + MySQL)
├── package.json                      # Root preview/test tooling scripts
├── vite.config.ts                    # Root preview Vite configuration
├── .env.example                      # Safe example environment variables
└── README.md
```

### Investigations Database Relationships (`backend/`)
- `investigations.patient_id` -> Foreign key (`@ManyToOne`, non-null, indexed) to `patients.id`.
- `investigations.visit_id` -> Foreign key (`@ManyToOne`, non-null, indexed) to `visits.id`.
- `InvestigationService` verifies that the visit's patient matches the linked patient, tracks `REQUESTED` -> `RESULT_RECORDED` -> `REVIEWED` status transitions, stores optional `external_report_ref` for external lab reports, and restricts `doctorReviewNotes` visibility to `DOCTOR` accounts.

---

## 4. Demo Accounts (Seeded Automatically)

| Role | Username | Password |
|---|---|---|
| **Admin** | `admin` | `admin123` |
| **Doctor** | `doctor1` | `doctor123` |
| **Nurse** | `nurse1` | `nurse123` |

*(For production deployment, replace or remove demo accounts and configure strong secrets via environment variables.)*

---

## 5. Running the Actual Spring Boot + MySQL Stack Locally

In normal local development, **only `backend/` and `frontend/` are required** (`server.ts` is not used):

### Prerequisites
- Java 17+
- MySQL 8+
- Node.js 20+

### Step 1: Create the MySQL Database
```sql
CREATE DATABASE phc_continuity_db;
```

### Step 2: Configure Environment Variables
Copy `backend/.env.example` or export variables in your shell:
```bash
export SPRING_DATASOURCE_URL="jdbc:mysql://localhost:3306/phc_continuity_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
export SPRING_DATASOURCE_USERNAME="root"
export SPRING_DATASOURCE_PASSWORD="your-mysql-password"
export PHC_JWT_SECRET="replace-with-a-32-plus-character-random-secret"
```

### Step 3: Run Backend Tests (Uses In-Memory H2, No MySQL Required)
```bash
cd backend
./mvnw test
```

### Step 4: Start the Spring Boot Backend (Port 8080, `/api` Context Path)
```bash
cd backend
./mvnw spring-boot:run
```

### Step 5: Start the React + Bootstrap 5 Frontend (Port 5173, Proxies `/api` to Port 8080)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. All `/api/*` requests go directly to your Java Spring Boot + MySQL backend.

---

## 6. Optional Cloud Preview / Root Verification Scripts

From the repository root:
```bash
npm install
npm run build    # Production Vite bundle -> dist/
npm test         # Automated API & RBAC workflow tests
npm run dev      # Optional Express + Vite preview on http://localhost:3000
```

---

## 7. Pushing Safely to GitHub (`phc-project-cleanup` Branch)

Never commit `.env`, `node_modules/`, `backend/target/`, `dist/`, or generated ZIP files (already ignored in `.gitignore`):
```bash
git checkout -b phc-project-cleanup
git status
git add .
git commit -m "Cleanup: convert frontend to JavaScript + Bootstrap 5 and verify PHC workflows"
git push -u origin phc-project-cleanup
```
