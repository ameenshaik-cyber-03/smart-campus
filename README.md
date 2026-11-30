# Smart Campus — AI-Powered Academic Assistant
> **Theme:** Generative AI & Autonomous Systems | **Type:** Academic Mini-Project Full-Stack Web Application  
> **Tagline:** Learn · Create · Track

---

## 🌟 Overview

**Smart Campus** is a production-grade academic web application designed to solve student workflow fragmentation and faculty administrative burden. Based on the 30-slide *"Generative AI and Autonomous Systems"* academic project, it integrates conversational Generative AI learning tools with deterministic, tamper-resistant autonomous workflows into a unified platform.

The system strictly decouples **generative AI assistance** (doubt solving, notes synthesis, practice quizzes) from **deterministic administrative actions** (attendance recording, enrollment checking, grade governance) to prevent AI hallucinations in high-stakes campus operations.

---

## 🏗️ System Architecture

```
                                USER (Browser)
                                      │
           ┌──────────────────────────┴──────────────────────────┐
           ▼                                                     ▼
    STUDENT PORTAL                                        FACULTY / ADMIN
   (Doubt Solver, Notes,                                 (Live QR Sessions,
    Quizzes, Check-In)                                    Roster, Audits)
           │                                                     │
           └──────────────────────────┬──────────────────────────┘
                                      ▼
                        REACT 19 + TAILWIND FRONTEND
                         (Vite, TypeScript, Zustand)
                                      │
                         JWT Bearer / Session Auth
                                      │
                        FASTAPI ASYNC BACKEND (Python)
                     (Argon2id, SlowAPI, OWASP Throttling)
                                      │
         ┌────────────────────────────┼────────────────────────────┐
         ▼                            ▼                            ▼
   PATH A: AI ASSISTANT       PATH B: NOTES & QUIZZES      PATH C: ATTENDANCE
   • RAG Syllabus Search      • Markdown Note Synthesis   • Cryptographic Codes
   • Structured Answers       • MCQ, True/False, Short    • Time-Window Bounds
   • Verifiable Citations     • Instant Feedback & Score  • Duplicate Prevention
   • Helpful/Unhelpful Vote   • Faculty Approval Gates    • Audit Justifications
         │                            │                            │
         └────────────────────────────┼────────────────────────────┘
                                      ▼
                      SQLITE / POSTGRESQL + VECTOR STORE
                     (Normalized Relational + TF-IDF RAG)
```

---

## 📦 Core Modules

### 🎓 Module 1: AI Study Assistant (RAG Doubt Solver)
- **Conversational Doubt Resolution**: Real-time academic query answering with simple (intuitive) and detailed (academic) depth modes.
- **Retrieval-Augmented Generation (RAG)**: Chunks uploaded course syllabi/PDFs into overlapping segments and retrieves top relevant context using cosine similarity.
- **Grounded Citations**: Outputs inline references to specific lecture documents and page numbers (e.g., `[CS401 Lecture Notes, Page 2]`).
- **Structured Explanations**: Follows a strict 8-point pedagogical structure:
  1. Introduction / Direct Answer
  2. Formal Definition
  3. In-Depth Theoretical Analysis
  4. Key Characteristics & Bullet Points
  5. Real-World Applications & Metaphors
  6. Step-by-Step Numerical/Procedural Breakdown
  7. Conclusion & Takeaways
  8. Course Citations & Follow-up Prompts
- **Student Feedback**: Helpful/Unhelpful feedback logging for continuous pedagogical tuning.

### 📝 Module 2: AI Notes & Quiz Generator
- **Notes Synthesis**: Generates structured Markdown revision guides from typed topics or lecture PDFs.
- **Quality Review Gates**: Faculty review and approve study notes before they become official published resources.
- **Assessment Engine**: Generates balanced practice assessments:
  - Multiple Choice Questions (MCQ)
  - True / False Questions
  - Short-Answer Concept Prompts
- **Interactive Exam Simulator**: Timed sessions, dynamic countdown timer, option navigator, instant score calculation, and question-by-question theoretical explanations.

### ⏱️ Module 3: Autonomous Attendance System
- **Faculty Session Launcher**: Faculty configures course, session date, and dynamic time window (e.g., 30 minutes).
- **Time-Limited QR & Codes**: Displays large projected QR code and unique 6-character session code (e.g. `GEN789`).
- **Deterministic 4-Step Validation**:
  1. *Authenticated Identity*: Verifies active student session.
  2. *Active Time Window*: Rejects expired codes or flags late arrivals.
  3. *Course Enrollment*: Ensures student is officially registered in the course.
  4. *Idempotent Duplicate Prevention*: Database unique constraint blocks double submissions.
- **Live Classroom Roster**: Real-time count of present, absent, late, and excused students.
- **Faculty Manual Correction with Mandatory Reason**: Faculty can override any attendance record, requiring a mandatory written justification (e.g., medical leave) permanently logged into the immutable audit trail.

---

## 🛡️ Security & Privacy Engineering

- **Password Cryptography**: Passwords hashed using **Argon2id** (OWASP recommended memory-hard algorithm).
- **Progressive Throttling**: Progressive lockout after excessive failed authentication attempts (10 failed attempts = 30-minute lock) to mitigate brute-force attacks.
- **Rate Limiting**: Integrated `slowapi` rate limiters on sensitive endpoints (`20 requests / 15 minutes` on `/auth/login`).
- **Session Revocation**: Password reset or change immediately revokes all active refresh tokens across other devices.
- **Two-Factor Authentication (TOTP)**: Built-in 2FA support compatible with Google Authenticator, Authy, and 1Password.
- **Confidentiality**: Zero credentials or API keys exposed to client bundles; `.env` excluded from version control via `.gitignore`.

---

## 🎨 Design System & Aesthetics

- **Primary Background**: Minimal White (`#FFFFFF`) and Clean Light Grey (`#F7F8FA`, `#FAFAFB`).
- **Typography**: Clean, accessible Inter typeface with clear hierarchy.
- **Accent Primary**: Academic Indigo (`#6478E8`).
- **Theme Modes**: Full support for Light, Dark (Slate/Charcoal), and System Default with inline anti-FOUC prevention.
- **Error Handling**: Dedicated custom 404 (Not Found), 403 (Access Forbidden), and 500 (Server Error) screens.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- Python 3.11+
- Node.js 18+ & pnpm (`npm install -g pnpm`)

### 2. Backend Setup
```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Run the database seeder (Creates departments, courses, RAG documents, and demo users)
python seed.py

# Launch the FastAPI backend server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
API Documentation will be available at: `http://127.0.0.1:8000/api/docs`

### 3. Frontend Setup
```bash
cd frontend

# Install packages
pnpm install

# Start Vite development server
pnpm dev
```
Open your browser at: `http://localhost:5173`

---

## 🔑 Demo Credentials

| Role | Email | Password | Primary Capabilities |
| :--- | :--- | :--- | :--- |
| **Student** | `student@smartcampus.edu` | `Student@12345` | AI Doubt Solver, Study Notes, Practice Quizzes, Code Check-In (`GEN789`) |
| **Faculty** | `prof.sharma@smartcampus.edu` | `Faculty@12345` | Launch Attendance Sessions, Live Roster, Manual Corrections, Approve Resources |
| **Admin** | `admin@smartcampus.edu` | `Admin@12345` | User Directory Management, Suspend/Activate, Institution Metrics, Forensic Audit Logs |

---

## 🧪 Verification & Testing

To execute the automated end-to-end verification test suite:
```bash
cd backend
python verify_e2e.py
```
*Tests Health check, Student/Faculty/Admin authentication, RAG chat with citations, Notes generation & publishing, Quiz scoring, Attendance duplicate check, and Audit logging.*
