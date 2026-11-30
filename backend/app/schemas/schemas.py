"""
Smart Campus – Pydantic Schemas
Request/response models for all API endpoints.
"""
from pydantic import BaseModel, EmailStr, field_validator, model_validator
from typing import Optional, List, Any
from datetime import datetime
import re


# ─── AUTH SCHEMAS ─────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    full_name: str
    institutional_email: EmailStr
    employee_student_id: str
    department_id: Optional[str] = None
    role: str  # student | faculty only — admin assigned separately
    password: str
    confirm_password: str

    @field_validator("full_name")
    @classmethod
    def name_not_empty(cls, v):
        if not v.strip():
            raise ValueError("Full name is required.")
        return v.strip()

    @field_validator("role")
    @classmethod
    def role_not_admin(cls, v):
        if v not in ("student", "faculty"):
            raise ValueError("Role must be student or faculty.")
        return v

    @field_validator("password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters.")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter.")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain at least one number.")
        return v

    @model_validator(mode="after")
    def passwords_match(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class LoginRequest(BaseModel):
    email: Optional[EmailStr] = None
    institutional_email: Optional[EmailStr] = None
    password: str
    remember_me: bool = False

    @model_validator(mode="after")
    def populate_email(self):
        if not self.email and not self.institutional_email:
            raise ValueError("Email is required.")
        if not self.email and self.institutional_email:
            self.email = self.institutional_email
        return self


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str
    confirm_password: str

    @model_validator(mode="after")
    def passwords_match(self):
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters.")
        return v


class VerifyEmailRequest(BaseModel):
    token: str


class SetupTFARequest(BaseModel):
    totp_code: str


class VerifyTFARequest(BaseModel):
    totp_code: str


class DisableTFARequest(BaseModel):
    totp_code: str
    password: str


class TFASetupResponse(BaseModel):
    secret: str
    qr_uri: str
    backup_codes: List[str]


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str
    confirm_password: str

    @model_validator(mode="after")
    def passwords_match(self):
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


# ─── USER SCHEMAS ─────────────────────────────────────────────────────────────

class UserResponse(BaseModel):
    user_id: str
    full_name: str
    institutional_email: str
    employee_student_id: str
    department_id: Optional[str]
    role: str
    is_active: bool
    is_email_verified: bool
    theme_preference: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    theme_preference: Optional[str] = None


class DepartmentResponse(BaseModel):
    dept_id: str
    name: str
    code: str

    model_config = {"from_attributes": True}


class SessionInfo(BaseModel):
    session_id: str
    ip_address: Optional[str]
    user_agent: Optional[str]
    created_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True}


# ─── COURSE SCHEMAS ───────────────────────────────────────────────────────────

class CourseResponse(BaseModel):
    course_id: str
    name: str
    code: str
    description: Optional[str]
    dept_id: str
    is_active: bool
    created_at: datetime
    faculty_id: Optional[str] = None

    model_config = {"from_attributes": True}


class EnrollmentResponse(BaseModel):
    enrollment_id: str
    course_id: str
    student_id: str
    enrolled_at: datetime
    status: str

    model_config = {"from_attributes": True}


class CreateCourseRequest(BaseModel):
    name: str
    code: str
    dept_id: str
    description: Optional[str] = None
    term_id: Optional[str] = None
    faculty_id: Optional[str] = None


# ─── CHAT SCHEMAS ─────────────────────────────────────────────────────────────

class ConversationResponse(BaseModel):
    conv_id: str
    course_id: Optional[str]
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class MessageResponse(BaseModel):
    msg_id: str
    role: str
    content: str
    source_chunks: Optional[str]
    feedback: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


class SendMessageRequest(BaseModel):
    content: str
    course_id: Optional[str] = None
    explanation_mode: str = "simple"  # simple | detailed
    doc_id: Optional[str] = None


class FeedbackRequest(BaseModel):
    feedback: str  # helpful | not_helpful


# ─── NOTES SCHEMAS ────────────────────────────────────────────────────────────

class GenerateNotesRequest(BaseModel):
    course_id: Optional[str] = None
    topic: Optional[str] = None
    doc_id: Optional[str] = None


class NoteResponse(BaseModel):
    note_id: str
    course_id: Optional[str]
    title: str
    content_markdown: str
    source_topic: Optional[str]
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UpdateNoteRequest(BaseModel):
    title: Optional[str] = None
    content_markdown: Optional[str] = None


# ─── QUIZ SCHEMAS ─────────────────────────────────────────────────────────────

class GenerateQuizRequest(BaseModel):
    course_id: Optional[str] = None
    topic: Optional[str] = None
    doc_id: Optional[str] = None
    difficulty: str = "medium"
    question_types: List[str] = ["mcq"]
    num_questions: int = 10
    timer_minutes: Optional[int] = None

    @field_validator("num_questions")
    @classmethod
    def valid_count(cls, v):
        if not (5 <= v <= 50):
            raise ValueError("Number of questions must be between 5 and 50.")
        return v


class QuestionResponse(BaseModel):
    question_id: str
    question_type: str
    question_text: str
    options: Optional[str]
    correct_answer: str
    explanation: Optional[str]
    source_reference: Optional[str]
    order_index: int

    model_config = {"from_attributes": True}


class QuizResponse(BaseModel):
    quiz_id: str
    course_id: Optional[str]
    title: str
    difficulty: str
    question_types: str
    source_topic: Optional[str]
    status: str
    timer_minutes: Optional[int]
    created_at: datetime
    questions: List[QuestionResponse] = []

    model_config = {"from_attributes": True}


class SubmitQuizRequest(BaseModel):
    answers: dict  # {question_id: answer}


class QuizAttemptResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    score: Optional[float]
    started_at: datetime
    submitted_at: Optional[datetime]

    model_config = {"from_attributes": True}


# ─── ATTENDANCE SCHEMAS ───────────────────────────────────────────────────────

class CreateSessionRequest(BaseModel):
    course_id: str
    session_date: datetime
    window_start: datetime
    window_end: datetime


class AttendanceSessionResponse(BaseModel):
    session_id: str
    course_id: str
    faculty_id: str
    session_date: datetime
    window_start: datetime
    window_end: datetime
    session_code: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CheckInRequest(BaseModel):
    session_code: str
    capture_method: str = "code"


class AttendanceRecordResponse(BaseModel):
    record_id: str
    session_id: str
    student_id: str
    status: str
    check_in_time: Optional[datetime]
    capture_method: str
    is_verified: bool
    is_exception: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CorrectAttendanceRequest(BaseModel):
    new_status: str
    reason: str

    @field_validator("reason")
    @classmethod
    def reason_required(cls, v):
        if not v.strip():
            raise ValueError("Reason for correction is required.")
        return v.strip()


class AttendanceCorrectionResponse(BaseModel):
    correction_id: str
    record_id: str
    previous_status: str
    new_status: str
    reason: str
    corrected_at: datetime

    model_config = {"from_attributes": True}


# ─── NOTIFICATION SCHEMAS ─────────────────────────────────────────────────────

class NotificationResponse(BaseModel):
    notif_id: str
    title: str
    body: str
    notif_type: str
    is_read: bool
    related_resource_id: Optional[str]
    created_at: datetime

    model_config = {"from_attributes": True}


# ─── GENERIC ──────────────────────────────────────────────────────────────────

class MessageOut(BaseModel):
    message: str


class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
