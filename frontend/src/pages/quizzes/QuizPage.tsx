import React, { useState, useEffect } from 'react';
import {
  HelpCircle,
  Sparkles,
  Clock,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Check,
  ChevronRight,
  ChevronLeft,
  Trash2
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

interface Question {
  question_id: string;
  question_type: string;
  question_text: string;
  options?: string;
  correct_answer: string;
  explanation?: string;
  order_index: number;
}

interface Quiz {
  quiz_id: string;
  course_id?: string;
  title: string;
  difficulty: string;
  question_types: string;
  source_topic?: string;
  status: string;
  timer_minutes: number;
  created_at: string;
  questions: Question[];
}

export const QuizPage: React.FC = () => {
  const { user } = useAuthStore();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<any[]>([]);

  // Generator State
  const [activeTab, setActiveTab] = useState<'quizzes' | 'generator'>('quizzes');
  const [topic, setTopic] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [numQuestions, setNumQuestions] = useState(5);
  const [timerMinutes, setTimerMinutes] = useState(15);
  const [includeMcq, setIncludeMcq] = useState(true);
  const [includeTf, setIncludeTf] = useState(true);
  const [includeShort, setIncludeShort] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  // Quiz Taking Modal State
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [quizResult, setQuizResult] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchQuizzes();
    fetchCourses();
  }, []);

  const fetchQuizzes = async () => {
    try {
      const res = await api.get('/quiz');
      setQuizzes(res.data);
    } catch (e) {
      console.error('Error fetching quizzes:', e);
    }
  };

  const fetchCourses = async () => {
    try {
      const res = await api.get('/courses');
      setCourses(res.data);
    } catch (e) {
      console.error('Error fetching courses:', e);
    }
  };

  // Timer countdown
  useEffect(() => {
    if (!activeQuiz || isSubmitted || timeLeftSeconds <= 0) return;
    const interval = setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev <= 1) {
          handleSubmitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeQuiz, isSubmitted, timeLeftSeconds]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;

    const types = [];
    if (includeMcq) types.push('mcq');
    if (includeTf) types.push('true_false');
    if (includeShort) types.push('short_answer');

    if (types.length === 0) {
      alert('Please select at least one question type.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await api.post('/quiz/generate', {
        topic: topic.trim(),
        course_id: selectedCourse || undefined,
        difficulty,
        num_questions: numQuestions,
        question_types: types,
        timer_minutes: timerMinutes,
      });

      setQuizzes((prev) => [res.data, ...prev]);
      setActiveTab('quizzes');
      setTopic('');
    } catch (e) {
      console.error('Error generating quiz:', e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setCurrentQuestionIndex(0);
    setSelectedAnswers({});
    setIsSubmitted(false);
    setQuizResult(null);
    setTimeLeftSeconds((quiz.timer_minutes || 15) * 60);
  };

  const handleAnswerSelect = (questionId: string, answer: string) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: answer,
    }));
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await api.post(`/quiz/${activeQuiz.quiz_id}/submit`, {
        answers: selectedAnswers,
      });
      setQuizResult(res.data);
      setIsSubmitted(true);
    } catch (e) {
      console.error('Error submitting quiz:', e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublish = async (quizId: string) => {
    try {
      const res = await api.post(`/quiz/${quizId}/publish`);
      setQuizzes((prev) => prev.map((q) => (q.quiz_id === quizId ? res.data : q)));
    } catch (e) {
      console.error('Error publishing quiz:', e);
    }
  };

  const handleDelete = async (quizId: string) => {
    try {
      await api.delete(`/quiz/${quizId}`);
      setQuizzes((prev) => prev.filter((q) => q.quiz_id !== quizId));
    } catch (e) {
      console.error('Error deleting quiz:', e);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const currentQ = activeQuiz?.questions[currentQuestionIndex];

  return (
    <div className="space-y-6">
      {/* Header and Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-campus-text dark:text-dark-text tracking-tight">
            AI Quiz & Practice Assessments
          </h1>
          <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
            Test and evaluate understanding with instant grading and detailed theoretical explanations.
          </p>
        </div>

        <div className="flex rounded-lg border border-campus-border bg-campus-card p-0.5 dark:border-dark-border dark:bg-dark-card">
          <button
            onClick={() => setActiveTab('quizzes')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'quizzes'
                ? 'bg-brand-500 text-white shadow-xs'
                : 'text-campus-muted hover:text-campus-text dark:text-dark-muted dark:hover:text-dark-text'
            }`}
          >
            Practice Quizzes
          </button>
          <button
            onClick={() => setActiveTab('generator')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              activeTab === 'generator'
                ? 'bg-brand-500 text-white shadow-xs'
                : 'text-campus-muted hover:text-campus-text dark:text-dark-muted dark:hover:text-dark-text'
            }`}
          >
            Create New Quiz
          </button>
        </div>
      </div>

      {/* Generator Tab */}
      {activeTab === 'generator' && (
        <Card className="max-w-2xl border-brand-200 dark:border-brand-900/40">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-brand-500" />
            <h2 className="text-base font-bold text-campus-text dark:text-dark-text">
              Configure New AI Assessment
            </h2>
          </div>

          <form onSubmit={handleGenerate} className="space-y-4">
            <Input
              label="Topic or Syllabus Domain"
              placeholder="e.g. RAG Vector Search & Retrieval Mechanisms"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
                  Target Course
                </label>
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(e.target.value)}
                  className="w-full rounded-lg border border-campus-border bg-campus-card px-3 py-2 text-xs font-medium text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
                >
                  <option value="">General Academic Material</option>
                  {courses.map((c) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
                  Difficulty Level
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-lg border border-campus-border bg-campus-card px-3 py-2 text-xs font-medium text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
                >
                  <option value="easy">Easy (Foundational)</option>
                  <option value="medium">Medium (Analytical)</option>
                  <option value="hard">Hard (Advanced Theory)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Number of Questions (5 - 50)"
                type="number"
                min={5}
                max={50}
                value={numQuestions}
                onChange={(e) => setNumQuestions(parseInt(e.target.value) || 5)}
                required
              />

              <Input
                label="Timer Duration (Minutes)"
                type="number"
                min={5}
                max={60}
                value={timerMinutes}
                onChange={(e) => setTimerMinutes(parseInt(e.target.value) || 15)}
                required
              />
            </div>

            <div className="space-y-2 pt-1">
              <label className="block text-xs font-semibold text-campus-text/80 dark:text-dark-text/80">
                Included Question Formats
              </label>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeMcq}
                    onChange={(e) => setIncludeMcq(e.target.checked)}
                    className="rounded text-brand-500"
                  />
                  <span>Multiple Choice (MCQ)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeTf}
                    onChange={(e) => setIncludeTf(e.target.checked)}
                    className="rounded text-brand-500"
                  />
                  <span>True / False</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeShort}
                    onChange={(e) => setIncludeShort(e.target.checked)}
                    className="rounded text-brand-500"
                  />
                  <span>Short Answer</span>
                </label>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              isLoading={isGenerating}
              disabled={isGenerating || !topic.trim()}
              className="w-full mt-2"
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Generate Practice Quiz
            </Button>
          </form>
        </Card>
      )}

      {/* Quiz List Tab */}
      {activeTab === 'quizzes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {quizzes.length === 0 ? (
            <Card className="col-span-full text-center py-12 text-xs text-campus-muted dark:text-dark-muted">
              No practice quizzes currently available. Click "Create New Quiz" to generate one.
            </Card>
          ) : (
            quizzes.map((quiz) => (
              <Card key={quiz.quiz_id} hoverable className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <Badge variant={quiz.difficulty === 'hard' ? 'danger' : quiz.difficulty === 'medium' ? 'brand' : 'success'}>
                      {quiz.difficulty}
                    </Badge>
                    <Badge variant={quiz.status === 'published' ? 'success' : 'neutral'}>
                      {quiz.status}
                    </Badge>
                  </div>
                  <h3 className="text-sm font-bold text-campus-text dark:text-dark-text line-clamp-2">
                    {quiz.title}
                  </h3>
                  <div className="flex items-center gap-3 text-xs text-campus-muted dark:text-dark-muted mt-3">
                    <span className="flex items-center gap-1">
                      <HelpCircle className="w-3.5 h-3.5" />
                      {quiz.questions?.length || 0} Questions
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {quiz.timer_minutes} Mins
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-5 pt-3 border-t border-campus-border dark:border-dark-border">
                  <Button
                    variant="primary"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleStartQuiz(quiz)}
                    leftIcon={<Play className="w-3.5 h-3.5" />}
                  >
                    Start Quiz
                  </Button>
                  {user?.role !== 'student' && quiz.status !== 'published' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePublish(quiz.quiz_id)}
                      leftIcon={<Check className="w-3.5 h-3.5" />}
                    >
                      Publish
                    </Button>
                  )}
                  {user?.role !== 'student' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(quiz.quiz_id)}
                      className="text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Quiz Modal */}
      {activeQuiz && (
        <Modal
          isOpen={true}
          onClose={() => setActiveQuiz(null)}
          title={isSubmitted ? 'Assessment Results & Review' : activeQuiz.title}
          maxWidth="2xl"
        >
          {!isSubmitted ? (
            <div className="space-y-5">
              {/* Top Progress & Timer */}
              <div className="flex items-center justify-between pb-3 border-b border-campus-border dark:border-dark-border">
                <span className="text-xs font-semibold text-campus-muted dark:text-dark-muted">
                  Question {currentQuestionIndex + 1} of {activeQuiz.questions.length}
                </span>
                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold ${
                    timeLeftSeconds < 120
                      ? 'bg-rose-100 text-rose-700 animate-pulse'
                      : 'bg-campus-subtle text-campus-text dark:bg-dark-subtle dark:text-dark-text'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatTime(timeLeftSeconds)}</span>
                </div>
              </div>

              {/* Current Question */}
              {currentQ && (
                <div className="space-y-4">
                  <div className="flex items-start gap-2.5">
                    <span className="text-xs font-bold text-brand-600 dark:text-brand-400 mt-0.5">
                      Q{currentQuestionIndex + 1}.
                    </span>
                    <p className="text-sm font-semibold text-campus-text dark:text-dark-text leading-relaxed">
                      {currentQ.question_text}
                    </p>
                  </div>

                  {/* Options */}
                  {currentQ.question_type === 'mcq' && currentQ.options && (
                    <div className="space-y-2 pl-6">
                      {JSON.parse(currentQ.options).map((opt: string, idx: number) => {
                        const isChosen = selectedAnswers[currentQ.question_id] === opt;
                        return (
                          <div
                            key={idx}
                            onClick={() => handleAnswerSelect(currentQ.question_id, opt)}
                            className={`p-3 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                              isChosen
                                ? 'border-brand-500 bg-brand-50/70 text-brand-800 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-300'
                                : 'border-campus-border hover:bg-campus-subtle dark:border-dark-border dark:hover:bg-dark-card'
                            }`}
                          >
                            <label className="flex items-center gap-2.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`q_${currentQ.question_id}`}
                                checked={isChosen}
                                onChange={() => {}}
                                className="text-brand-500 focus:ring-brand-400"
                              />
                              <span>{opt}</span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {currentQ.question_type === 'true_false' && (
                    <div className="flex gap-3 pl-6">
                      {['True', 'False'].map((opt) => {
                        const isChosen = selectedAnswers[currentQ.question_id] === opt;
                        return (
                          <div
                            key={opt}
                            onClick={() => handleAnswerSelect(currentQ.question_id, opt)}
                            className={`flex-1 p-3 rounded-xl border text-xs font-semibold text-center cursor-pointer transition-all ${
                              isChosen
                                ? 'border-brand-500 bg-brand-50/70 text-brand-800 dark:border-brand-500 dark:bg-brand-950/40 dark:text-brand-300'
                                : 'border-campus-border hover:bg-campus-subtle dark:border-dark-border dark:hover:bg-dark-card'
                            }`}
                          >
                            {opt}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {currentQ.question_type === 'short_answer' && (
                    <div className="pl-6">
                      <textarea
                        rows={3}
                        placeholder="Type your explanation or summary here..."
                        value={selectedAnswers[currentQ.question_id] || ''}
                        onChange={(e) => handleAnswerSelect(currentQ.question_id, e.target.value)}
                        className="w-full rounded-xl border border-campus-border bg-campus-subtle p-3 text-xs text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-subtle dark:text-dark-text"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Navigation Controls */}
              <div className="flex items-center justify-between pt-4 border-t border-campus-border dark:border-dark-border">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentQuestionIndex === 0}
                  onClick={() => setCurrentQuestionIndex((prev) => prev - 1)}
                  leftIcon={<ChevronLeft className="w-4 h-4" />}
                >
                  Previous
                </Button>

                {currentQuestionIndex < activeQuiz.questions.length - 1 ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                    rightIcon={<ChevronRight className="w-4 h-4" />}
                  >
                    Next Question
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSubmitQuiz}
                    isLoading={isSubmitting}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    Finish & Submit Quiz
                  </Button>
                )}
              </div>
            </div>
          ) : (
            /* Results Screen */
            <div className="space-y-5">
              <div className="text-center space-y-2 py-3 bg-brand-50/50 rounded-2xl dark:bg-brand-950/20">
                <p className="text-xs uppercase tracking-wider text-brand-600 font-bold dark:text-brand-400">
                  Performance Score
                </p>
                <div className="text-4xl font-extrabold text-campus-text dark:text-dark-text">
                  {quizResult?.score}%
                </div>
                <p className="text-xs text-campus-muted dark:text-dark-muted">
                  Correctly answered {quizResult?.correct_count} out of {quizResult?.total_questions} questions.
                </p>
              </div>

              {/* Detailed Breakdown */}
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {quizResult?.feedback?.map((fb: any, idx: number) => (
                  <div
                    key={fb.question_id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      fb.is_correct
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20'
                        : 'border-rose-200 bg-rose-50/40 dark:border-rose-900/40 dark:bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-campus-text dark:text-dark-text">
                        {idx + 1}. {fb.question_text}
                      </p>
                      {fb.is_correct ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-campus-muted dark:text-dark-muted">
                      Your answer:{' '}
                      <span className={fb.is_correct ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                        {fb.student_answer || '(Empty)'}
                      </span>
                    </p>
                    {!fb.is_correct && (
                      <p className="text-[11px] text-campus-muted dark:text-dark-muted">
                        Expected answer: <span className="font-semibold text-campus-text dark:text-dark-text">{fb.correct_answer}</span>
                      </p>
                    )}
                    {fb.explanation && (
                      <div className="mt-1 pt-1 border-t border-campus-border/60 text-[11px] text-campus-muted dark:text-dark-muted">
                        <strong className="text-campus-text dark:text-dark-text">Explanation:</strong> {fb.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-campus-border dark:border-dark-border">
                <Button variant="secondary" size="sm" onClick={() => handleStartQuiz(activeQuiz)}>
                  Retake Quiz
                </Button>
                <Button variant="primary" size="sm" onClick={() => setActiveQuiz(null)}>
                  Close Review
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
};
