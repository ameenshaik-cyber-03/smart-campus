"""
Attendance API – Module 3: Autonomous Attendance System.
Handles session creation, time-limited QR/code check-in, duplicate prevention,
live session roster, exception review, manual faculty correction with audit trail, and analytics.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func, and_
from typing import List, Optional
from datetime import datetime, timezone
import logging

from app.core.database import get_db
from app.core.exceptions import (
    NotFoundException, ForbiddenException, ConflictException, BadRequestException
)
from app.core.security import generate_session_code
from app.models.models import (
    User, AttendanceSession, AttendanceRecord, AttendanceCorrection,
    Course, Enrollment, Notification
)
from app.schemas.schemas import (
    CreateSessionRequest, AttendanceSessionResponse, CheckInRequest,
    AttendanceRecordResponse, CorrectAttendanceRequest, AttendanceCorrectionResponse,
    MessageOut
)
from app.api.deps import get_current_user, require_faculty, require_student
from app.services.audit_service import log_action

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/sessions", response_model=AttendanceSessionResponse, status_code=201)
async def create_session(
    req: CreateSessionRequest,
    current_user: User = Depends(require_faculty),
    db: AsyncSession = Depends(get_db)
):
    course_res = await db.execute(select(Course).where(Course.course_id == req.course_id))
    course = course_res.scalar_one_or_none()
    if not course:
        raise NotFoundException("Course not found.")

    if current_user.role == "faculty" and course.faculty_id != current_user.user_id:
        raise ForbiddenException("You are not assigned to this course.")

    # Generate unique 6-character session code
    session_code = generate_session_code()
    
    # Ensure code is unique among active sessions
    code_check = await db.execute(
        select(AttendanceSession).where(
            AttendanceSession.session_code == session_code,
            AttendanceSession.is_active == True
        )
    )
    while code_check.scalar_one_or_none():
        session_code = generate_session_code()
        code_check = await db.execute(
            select(AttendanceSession).where(
                AttendanceSession.session_code == session_code,
                AttendanceSession.is_active == True
            )
        )

    session = AttendanceSession(
        course_id=req.course_id,
        faculty_id=current_user.user_id,
        session_date=req.session_date,
        window_start=req.window_start,
        window_end=req.window_end,
        session_code=session_code,
        is_active=True
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)

    # Initialize absent records for all enrolled students automatically
    enrollments_res = await db.execute(
        select(Enrollment).where(
            Enrollment.course_id == req.course_id,
            Enrollment.status == "enrolled"
        )
    )
    enrolled_students = enrollments_res.scalars().all()
    for enr in enrolled_students:
        record = AttendanceRecord(
            session_id=session.session_id,
            student_id=enr.student_id,
            status="absent",
            capture_method="system_init",
            is_verified=False
        )
        db.add(record)
    
    await db.commit()

    return session


@router.get("/sessions", response_model=List[AttendanceSessionResponse])
async def list_sessions(
    course_id: Optional[str] = None,
    is_active: Optional[bool] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(AttendanceSession)
    if current_user.role == "faculty":
        query = query.where(AttendanceSession.faculty_id == current_user.user_id)
    elif current_user.role == "student":
        # Students see sessions for courses they are enrolled in
        enrolled_res = await db.execute(
            select(Enrollment.course_id).where(
                Enrollment.student_id == current_user.user_id,
                Enrollment.status == "enrolled"
            )
        )
        enrolled_course_ids = enrolled_res.scalars().all()
        query = query.where(AttendanceSession.course_id.in_(enrolled_course_ids))

    if course_id:
        query = query.where(AttendanceSession.course_id == course_id)
    if is_active is not None:
        query = query.where(AttendanceSession.is_active == is_active)

    query = query.order_by(desc(AttendanceSession.created_at))
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/sessions/{session_id}")
async def get_session_details(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    s_res = await db.execute(select(AttendanceSession).where(AttendanceSession.session_id == session_id))
    session = s_res.scalar_one_or_none()
    if not session:
        raise NotFoundException("Attendance session not found.")

    c_res = await db.execute(select(Course).where(Course.course_id == session.course_id))
    course = c_res.scalar_one_or_none()

    # Roster of records
    records_res = await db.execute(
        select(AttendanceRecord, User)
        .join(User, AttendanceRecord.student_id == User.user_id)
        .where(AttendanceRecord.session_id == session_id)
        .order_by(User.full_name)
    )
    records_data = []
    present_cnt = 0
    absent_cnt = 0
    late_cnt = 0
    excused_cnt = 0

    for rec, user in records_res.all():
        if rec.status == "present":
            present_cnt += 1
        elif rec.status == "absent":
            absent_cnt += 1
        elif rec.status == "late":
            late_cnt += 1
        elif rec.status == "excused":
            excused_cnt += 1

        records_data.append({
            "record_id": rec.record_id,
            "student_id": rec.student_id,
            "student_name": user.full_name,
            "student_roll": user.employee_student_id,
            "student_email": user.institutional_email,
            "status": rec.status,
            "check_in_time": rec.check_in_time,
            "capture_method": rec.capture_method,
            "is_verified": rec.is_verified,
            "is_exception": rec.is_exception,
            "created_at": rec.created_at
        })

    return {
        "session": {
            "session_id": session.session_id,
            "course_id": session.course_id,
            "course_name": course.name if course else "Unknown",
            "course_code": course.code if course else "",
            "session_date": session.session_date,
            "window_start": session.window_start,
            "window_end": session.window_end,
            "session_code": session.session_code,
            "is_active": session.is_active,
            "created_at": session.created_at
        },
        "stats": {
            "total_enrolled": len(records_data),
            "present": present_cnt,
            "absent": absent_cnt,
            "late": late_cnt,
            "excused": excused_cnt
        },
        "roster": records_data
    }


@router.post("/check-in", response_model=AttendanceRecordResponse)
async def check_in(
    req: CheckInRequest,
    current_user: User = Depends(require_student),
    db: AsyncSession = Depends(get_db)
):
    """
    Autonomous attendance check-in with complete validation pipeline:
    1. Active session matching code
    2. Time window validation
    3. Course enrollment validation
    4. Duplicate submission check
    """
    now = datetime.now(timezone.utc)
    code = req.session_code.strip().upper()

    # 1. Look up session
    s_res = await db.execute(
        select(AttendanceSession).where(
            AttendanceSession.session_code == code,
            AttendanceSession.is_active == True
        )
    )
    session = s_res.scalar_one_or_none()
    if not session:
        raise NotFoundException("Invalid or inactive session code. Please verify with your instructor.")

    # 2. Check time window
    # Make datetimes comparable (handle timezone awareness)
    window_start = session.window_start
    window_end = session.window_end
    if window_start.tzinfo is None:
        window_start = window_start.replace(tzinfo=timezone.utc)
    if window_end.tzinfo is None:
        window_end = window_end.replace(tzinfo=timezone.utc)

    if now < window_start:
        raise BadRequestException("Check-in window has not opened yet.")
    
    is_late = now > window_end

    # 3. Check enrollment
    enr_res = await db.execute(
        select(Enrollment).where(
            Enrollment.course_id == session.course_id,
            Enrollment.student_id == current_user.user_id,
            Enrollment.status == "enrolled"
        )
    )
    enrollment = enr_res.scalar_one_or_none()
    if not enrollment:
        raise ForbiddenException("You are not enrolled in this course.")

    # 4. Check existing record
    rec_res = await db.execute(
        select(AttendanceRecord).where(
            AttendanceRecord.session_id == session.session_id,
            AttendanceRecord.student_id == current_user.user_id
        )
    )
    record = rec_res.scalar_one_or_none()

    if record and record.status in ["present", "late", "excused"]:
        raise ConflictException(f"Attendance already marked as {record.status} at {record.check_in_time}.")

    status_to_mark = "late" if is_late else "present"

    if record:
        # Update pre-created absent record
        record.status = status_to_mark
        record.check_in_time = now
        record.capture_method = req.capture_method
        record.is_verified = True
        record.is_exception = is_late
    else:
        # Create fresh record
        record = AttendanceRecord(
            session_id=session.session_id,
            student_id=current_user.user_id,
            status=status_to_mark,
            check_in_time=now,
            capture_method=req.capture_method,
            is_verified=True,
            is_exception=is_late
        )
        db.add(record)

    await db.commit()
    await db.refresh(record)
    return record


@router.patch("/records/{record_id}/correct", response_model=AttendanceRecordResponse)
async def correct_attendance(
    record_id: str,
    req: CorrectAttendanceRequest,
    current_user: User = Depends(require_faculty),
    db: AsyncSession = Depends(get_db)
):
    """
    Faculty manual correction with mandatory reason and immutable audit trail.
    """
    rec_res = await db.execute(
        select(AttendanceRecord).where(AttendanceRecord.record_id == record_id)
    )
    record = rec_res.scalar_one_or_none()
    if not record:
        raise NotFoundException("Attendance record not found.")

    valid_statuses = ["present", "absent", "late", "excused"]
    if req.new_status not in valid_statuses:
        raise BadRequestException(f"Invalid status. Must be one of: {', '.join(valid_statuses)}")

    prev_status = record.status
    record.status = req.new_status

    # Record correction audit entry
    correction = AttendanceCorrection(
        record_id=record.record_id,
        corrected_by=current_user.user_id,
        previous_status=prev_status,
        new_status=req.new_status,
        reason=req.reason.strip()
    )
    db.add(correction)

    # Notify student
    notif = Notification(
        user_id=record.student_id,
        title="Attendance Status Updated",
        body=f"Your attendance status was changed from {prev_status} to {req.new_status}. Reason: {req.reason}",
        notif_type="attendance_correction",
        related_resource_id=record.session_id
    )
    db.add(notif)

    await db.commit()
    await db.refresh(record)
    return record


@router.get("/reports/student")
async def get_student_attendance_report(
    current_user: User = Depends(require_student),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns student-wise attendance overview across all enrolled courses.
    """
    enrolled_res = await db.execute(
        select(Enrollment, Course)
        .join(Course, Enrollment.course_id == Course.course_id)
        .where(Enrollment.student_id == current_user.user_id)
    )
    courses = enrolled_res.all()

    report = []
    overall_total = 0
    overall_attended = 0

    for enr, course in courses:
        records_res = await db.execute(
            select(AttendanceRecord)
            .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.session_id)
            .where(
                AttendanceSession.course_id == course.course_id,
                AttendanceRecord.student_id == current_user.user_id
            )
        )
        records = records_res.scalars().all()
        total_sessions = len(records)
        attended_sessions = sum(1 for r in records if r.status in ["present", "late"])

        overall_total += total_sessions
        overall_attended += attended_sessions

        rate = round((attended_sessions / total_sessions * 100), 1) if total_sessions > 0 else 100.0

        report.append({
            "course_id": course.course_id,
            "course_name": course.name,
            "course_code": course.code,
            "total_classes": total_sessions,
            "attended_classes": attended_sessions,
            "attendance_rate": rate,
            "status": "Good" if rate >= 75 else "Low Attendance Warning"
        })

    overall_rate = round((overall_attended / overall_total * 100), 1) if overall_total > 0 else 100.0

    return {
        "overall_attendance_rate": overall_rate,
        "total_classes": overall_total,
        "total_attended": overall_attended,
        "courses": report
    }


@router.get("/reports/course/{course_id}")
async def get_course_attendance_report(
    course_id: str,
    current_user: User = Depends(require_faculty),
    db: AsyncSession = Depends(get_db)
):
    """
    Returns faculty course-level attendance analytics, class-wise distribution, and low attendance flags.
    """
    course_res = await db.execute(select(Course).where(Course.course_id == course_id))
    course = course_res.scalar_one_or_none()
    if not course:
        raise NotFoundException("Course not found.")

    sessions_res = await db.execute(
        select(AttendanceSession)
        .where(AttendanceSession.course_id == course_id)
        .order_by(AttendanceSession.session_date)
    )
    sessions = sessions_res.scalars().all()

    enrollments_res = await db.execute(
        select(Enrollment, User)
        .join(User, Enrollment.student_id == User.user_id)
        .where(Enrollment.course_id == course_id)
    )
    enrolled_students = enrollments_res.all()

    student_stats = []
    total_sessions_count = len(sessions)

    for enr, student in enrolled_students:
        rec_res = await db.execute(
            select(AttendanceRecord)
            .join(AttendanceSession, AttendanceRecord.session_id == AttendanceSession.session_id)
            .where(
                AttendanceSession.course_id == course_id,
                AttendanceRecord.student_id == student.user_id
            )
        )
        student_records = rec_res.scalars().all()
        attended = sum(1 for r in student_records if r.status in ["present", "late"])
        pct = round((attended / total_sessions_count * 100), 1) if total_sessions_count > 0 else 100.0
        
        student_stats.append({
            "student_id": student.user_id,
            "name": student.full_name,
            "roll_no": student.employee_student_id,
            "email": student.institutional_email,
            "total_sessions": total_sessions_count,
            "attended_sessions": attended,
            "percentage": pct,
            "is_critical": pct < 75.0
        })

    avg_attendance = round(
        sum(s["percentage"] for s in student_stats) / max(len(student_stats), 1), 1
    )

    return {
        "course_id": course.course_id,
        "course_name": course.name,
        "course_code": course.code,
        "total_sessions": total_sessions_count,
        "total_enrolled": len(student_stats),
        "average_attendance": avg_attendance,
        "critical_students_count": sum(1 for s in student_stats if s["is_critical"]),
        "students": student_stats
    }
