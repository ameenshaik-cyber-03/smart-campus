import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  FileText,
  UploadCloud,
  CheckCircle,
  Clock,
  Download,
  Plus,
  ShieldCheck,
  Check
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

export const CoursesPage: React.FC = () => {
  const { user } = useAuthStore();
  const isFacultyOrAdmin = user?.role === 'faculty' || user?.role === 'admin';

  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<any | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [fileToUpload, setFileToUpload] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const res = await api.get('/courses');
      setCourses(res.data);
      if (res.data.length > 0) {
        setSelectedCourse(res.data[0]);
        fetchDocuments(res.data[0].course_id);
      }
    } catch (e) {
      console.error('Error fetching courses:', e);
    }
  };

  const fetchDocuments = async (courseId: string) => {
    try {
      const res = await api.get(`/courses/${courseId}/documents`);
      setDocuments(res.data);
    } catch (e) {
      console.error('Error fetching course documents:', e);
    }
  };

  const handleSelectCourse = (course: any) => {
    setSelectedCourse(course);
    fetchDocuments(course.course_id);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type !== 'application/pdf') {
        setUploadError('Only PDF files are supported for syllabus extraction.');
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        setUploadError('PDF exceeds maximum allowed size of 25 MB.');
        return;
      }
      setUploadError(null);
      setFileToUpload(file);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToUpload || !selectedCourse || isUploading) return;

    setIsUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append('file', fileToUpload);

    try {
      await api.post(`/courses/${selectedCourse.course_id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setIsUploadOpen(false);
      setFileToUpload(null);
      fetchDocuments(selectedCourse.course_id);
    } catch (err: any) {
      setUploadError(err.response?.data?.detail || 'Failed to upload document.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleApproveDocument = async (docId: string) => {
    try {
      await api.post(`/courses/documents/${docId}/approve`);
      if (selectedCourse) fetchDocuments(selectedCourse.course_id);
    } catch (e) {
      console.error('Error approving document:', e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-campus-text dark:text-dark-text tracking-tight">
            Academic Courses & Verified Documents
          </h1>
          <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
            Course syllabi and verified lecture notes grounding the AI Study Assistant.
          </p>
        </div>

        {isFacultyOrAdmin && selectedCourse && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsUploadOpen(true)}
            leftIcon={<UploadCloud className="w-4 h-4" />}
          >
            Upload Lecture PDF
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Course Cards */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
            Course Directory
          </h2>
          <div className="space-y-2.5">
            {courses.map((course) => (
              <div
                key={course.course_id}
                onClick={() => handleSelectCourse(course)}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  selectedCourse?.course_id === course.course_id
                    ? 'border-brand-500 bg-brand-50/50 dark:border-brand-600 dark:bg-brand-950/40 shadow-xs'
                    : 'border-campus-border bg-campus-card hover:border-brand-300 dark:border-dark-border dark:bg-dark-card'
                }`}
              >
                <Badge variant="brand" className="mb-1">
                  {course.code}
                </Badge>
                <h3 className="text-sm font-bold text-campus-text dark:text-dark-text">
                  {course.name}
                </h3>
                <p className="text-xs text-campus-muted dark:text-dark-muted line-clamp-2 mt-1">
                  {course.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Course Document Details */}
        <div className="md:col-span-2">
          {selectedCourse ? (
            <Card className="space-y-5">
              <div className="pb-4 border-b border-campus-border dark:border-dark-border">
                <Badge variant="brand" className="mb-1">
                  {selectedCourse.code}
                </Badge>
                <h2 className="text-lg font-bold text-campus-text dark:text-dark-text">
                  {selectedCourse.name}
                </h2>
                <p className="text-xs text-campus-muted dark:text-dark-muted mt-1">
                  {selectedCourse.description}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
                    Approved RAG Context Documents ({documents.length})
                  </h3>
                  <span className="text-[11px] text-campus-muted dark:text-dark-muted">
                    Auto-chunked for citation grounding
                  </span>
                </div>

                <div className="space-y-2.5">
                  {documents.length === 0 ? (
                    <div className="text-center py-8 rounded-xl border border-dashed border-campus-border text-xs text-campus-muted dark:border-dark-border">
                      No documents uploaded yet for this course.
                    </div>
                  ) : (
                    documents.map((doc) => (
                      <div
                        key={doc.doc_id}
                        className="flex items-center justify-between p-3.5 rounded-xl border border-campus-border bg-campus-subtle/50 dark:border-dark-border dark:bg-dark-subtle/30"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center dark:bg-brand-950/40 dark:text-brand-400">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-campus-text dark:text-dark-text">
                              {doc.original_filename}
                            </p>
                            <p className="text-[10px] text-campus-muted dark:text-dark-muted">
                              {(doc.file_size / 1024 / 1024).toFixed(2)} MB · {doc.total_pages || 4} Pages · Chunked for RAG
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge variant={doc.is_approved ? 'success' : 'warning'}>
                            {doc.is_approved ? 'Verified Syllabus' : 'Pending Approval'}
                          </Badge>
                          {isFacultyOrAdmin && !doc.is_approved && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleApproveDocument(doc.doc_id)}
                              leftIcon={<Check className="w-3.5 h-3.5" />}
                            >
                              Approve
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </Card>
          ) : (
            <Card className="text-center py-12 text-xs text-campus-muted dark:text-dark-muted">
              Select a course to inspect approved documents.
            </Card>
          )}
        </div>
      </div>

      {/* Upload Modal */}
      <Modal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        title={`Upload Syllabus PDF: ${selectedCourse?.code}`}
        maxWidth="md"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 dark:bg-rose-950/30 dark:border-rose-900/50 dark:text-rose-300">
              {uploadError}
            </div>
          )}

          <div className="border-2 border-dashed border-campus-border rounded-2xl p-6 text-center hover:border-brand-400 dark:border-dark-border transition-colors">
            <UploadCloud className="w-10 h-10 text-campus-muted mx-auto mb-2" />
            <p className="text-xs font-semibold text-campus-text dark:text-dark-text">
              Choose a PDF lecture document
            </p>
            <p className="text-[11px] text-campus-muted dark:text-dark-muted mt-1">
              Supports syllabus, lecture notes, textbook chapters (Max 25 MB).
            </p>
            <input
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
              className="mt-3 block w-full text-xs text-campus-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 dark:file:bg-brand-950/40 dark:file:text-brand-300"
              required
            />
          </div>

          {fileToUpload && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-campus-subtle text-xs dark:bg-dark-subtle">
              <FileText className="w-4 h-4 text-brand-500" />
              <span className="font-medium truncate">{fileToUpload.name}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-campus-border dark:border-dark-border">
            <Button variant="secondary" size="sm" onClick={() => setIsUploadOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isUploading}
              disabled={!fileToUpload || isUploading}
              leftIcon={<UploadCloud className="w-4 h-4" />}
            >
              Upload & Extract Chunks
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
