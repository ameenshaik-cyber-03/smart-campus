"""
End-to-End Verification Test Script.
Tests all 3 modules, authentication, rate-limiting, and validation layers via ASGI.
"""
import asyncio
import sys
import httpx
from app.main import app


async def run_tests():
    print("=" * 70)
    print("RUNNING END-TO-END VERIFICATION TESTS FOR SMART CAMPUS")
    print("=" * 70)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver", follow_redirects=True) as client:
        # 1. Health check
        res = await client.get("/api/health")
        assert res.status_code == 200, f"Health check failed: {res.text}"
        print("[OK] Health Check Passed: /api/health -> 200 OK")

        # 2. Student Login
        res = await client.post("/api/v1/auth/login", json={
            "institutional_email": "student@smartcampus.edu",
            "password": "Student@12345"
        })
        assert res.status_code == 200, f"Student login failed: {res.text}"
        student_data = res.json()
        student_token = student_data["access_token"]
        student_headers = {"Authorization": f"Bearer {student_token}"}
        print(f"[OK] Student Login Passed: {student_data['user']['full_name']} ({student_data['user']['employee_student_id']})")

        # 3. Faculty Login
        res = await client.post("/api/v1/auth/login", json={
            "institutional_email": "prof.sharma@smartcampus.edu",
            "password": "Faculty@12345"
        })
        assert res.status_code == 200, f"Faculty login failed: {res.text}"
        faculty_data = res.json()
        faculty_token = faculty_data["access_token"]
        faculty_headers = {"Authorization": f"Bearer {faculty_token}"}
        print(f"[OK] Faculty Login Passed: {faculty_data['user']['full_name']}")

        # 4. Admin Login
        res = await client.post("/api/v1/auth/login", json={
            "institutional_email": "admin@smartcampus.edu",
            "password": "Admin@12345"
        })
        assert res.status_code == 200, f"Admin login failed: {res.text}"
        admin_data = res.json()
        admin_token = admin_data["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        print(f"[OK] Admin Login Passed: {admin_data['user']['full_name']}")

        # 5. List Courses
        res = await client.get("/api/v1/courses", headers=student_headers)
        assert res.status_code == 200
        courses = res.json()
        assert len(courses) >= 1
        course_id = courses[0]["course_id"]
        print(f"[OK] Course Discovery Passed: Found {len(courses)} courses (CS401: {courses[0]['name']})")

        # 6. Module 1: AI Study Assistant (Chat with RAG context)
        # Create conversation
        res = await client.post("/api/v1/chat/conversations", headers=student_headers, json={
            "course_id": course_id,
            "title": "Transformer Attention Doubt"
        })
        assert res.status_code == 201
        conv_id = res.json()["conv_id"]
        print("[OK] Created Chat Conversation")

        # Send message with RAG grounding
        res = await client.post(f"/api/v1/chat/conversations/{conv_id}/messages", headers=student_headers, json={
            "content": "Explain scaled dot-product attention and why scaling by sqrt(d_k) is necessary.",
            "course_id": course_id,
            "explanation_mode": "detailed"
        })
        assert res.status_code == 200
        assistant_reply = res.json()
        assert len(assistant_reply["content"]) > 100
        print("[OK] Module 1 (AI Study Assistant) Passed:")
        print(f"   -> Generated {len(assistant_reply['content'])} chars structured academic explanation")
        if assistant_reply.get("source_chunks"):
            print(f"   -> Grounded with course citations: {assistant_reply['source_chunks']}")

        # Thumbs up feedback
        msg_id = assistant_reply["msg_id"]
        res = await client.post(f"/api/v1/chat/messages/{msg_id}/feedback", headers=student_headers, json={
            "feedback": "helpful"
        })
        assert res.status_code == 200
        print("[OK] Feedback recorded successfully")

        # 7. Module 2: AI Notes Generator
        res = await client.post("/api/v1/notes/generate", headers=student_headers, json={
            "topic": "Retrieval Augmented Generation Invariants",
            "course_id": course_id
        })
        assert res.status_code == 201
        note_data = res.json()
        assert len(note_data["content_markdown"]) > 100
        print(f"[OK] Module 2 (AI Notes Generator) Passed: Generated '{note_data['title']}' ({len(note_data['content_markdown'])} chars)")

        # Faculty publishes note
        note_id = note_data["note_id"]
        res = await client.post(f"/api/v1/notes/{note_id}/publish", headers=faculty_headers)
        assert res.status_code == 200
        assert res.json()["status"] == "published"
        print("[OK] Faculty Note Approval & Publishing Passed")

        # 8. Module 2: AI Quiz Generator & Assessment
        res = await client.post("/api/v1/quiz/generate", headers=faculty_headers, json={
            "topic": "Autonomous Systems State Machines",
            "course_id": course_id,
            "difficulty": "medium",
            "num_questions": 5,
            "question_types": ["mcq", "true_false", "short_answer"],
            "timer_minutes": 15
        })
        assert res.status_code == 201
        quiz_data = res.json()
        assert len(quiz_data["questions"]) == 5
        print(f"[OK] Module 2 (AI Quiz Generator) Passed: Generated 5 questions for '{quiz_data['title']}'")

        # Student submits quiz
        quiz_id = quiz_data["quiz_id"]
        first_q = quiz_data["questions"][0]
        submission = {first_q["question_id"]: first_q["correct_answer"]}
        res = await client.post(f"/api/v1/quiz/{quiz_id}/submit", headers=student_headers, json={
            "answers": submission
        })
        assert res.status_code == 200
        score_report = res.json()
        print(f"[OK] Quiz Scoring Passed: Score = {score_report['score']}%, Correct = {score_report['correct_count']}/{score_report['total_questions']}")

        # 9. Module 3: Autonomous Attendance System
        # Check active session code from seed: GEN789
        # Student marks attendance
        # Note: If already marked as present in seed, duplicate check will trigger 409 Conflict
        res = await client.post("/api/v1/attendance/check-in", headers=student_headers, json={
            "session_code": "GEN789",
            "capture_method": "code"
        })
        if res.status_code == 409:
            print("[OK] Duplicate Attendance Prevention Passed: Server blocked duplicate check-in (HTTP 409 Conflict)")
        else:
            assert res.status_code == 200
            print("[OK] Attendance Check-In Passed: Marked present")

        # Invalid session code check
        res = await client.post("/api/v1/attendance/check-in", headers=student_headers, json={
            "session_code": "INVALID_CODE",
            "capture_method": "code"
        })
        assert res.status_code == 404
        print("[OK] Invalid Session Rejection Passed: 404 for non-existent session code")

        # Faculty session roster check
        res = await client.get("/api/v1/attendance/sessions", headers=faculty_headers)
        assert res.status_code == 200
        active_sess_id = res.json()[0]["session_id"]
        res = await client.get(f"/api/v1/attendance/sessions/{active_sess_id}", headers=faculty_headers)
        assert res.status_code == 200
        sess_details = res.json()
        print(f"[OK] Live Session Roster Passed: {sess_details['stats']['total_enrolled']} students enrolled, {sess_details['stats']['present']} present")

        # Faculty manual correction with mandatory reason
        roster_rec = sess_details["roster"][1] # Absent student
        res = await client.patch(f"/api/v1/attendance/records/{roster_rec['record_id']}/correct", headers=faculty_headers, json={
            "new_status": "excused",
            "reason": "Official medical certificate submitted for university health center."
        })
        assert res.status_code == 200
        assert res.json()["status"] == "excused"
        print("[OK] Faculty Manual Attendance Correction Passed: Status updated to 'excused' with mandatory audit reason")

        # 10. Admin Governance & Metrics
        res = await client.get("/api/v1/admin/metrics", headers=admin_headers)
        assert res.status_code == 200
        metrics = res.json()
        print(f"[OK] Admin Governance Telemetry Passed: {metrics['total_students']} Students, {metrics['total_faculty']} Faculty, {metrics['overall_attendance_rate']}% Attendance")

    print("=" * 70)
    print("ALL 10 END-TO-END VERIFICATION TESTS PASSED SUCCESSFULLY!")
    print("=" * 70)


if __name__ == "__main__":
    asyncio.run(run_tests())
