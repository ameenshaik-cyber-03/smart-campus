import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  FileText,
  Sparkles,
  Plus,
  BookOpen,
  CheckCircle,
  Copy,
  Check,
  Download,
  Trash2,
  Share2
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { useAuthStore } from '../../stores/authStore';
import api from '../../services/api';

interface Note {
  note_id: string;
  course_id?: string;
  title: string;
  content_markdown: string;
  source_topic?: string;
  status: string;
  created_at: string;
}

export const NotesPage: React.FC = () => {
  const { user } = useAuthStore();
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [courses, setCourses] = useState<any[]>([]);

  // Generation Form State
  const [topic, setTopic] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [nRes, cRes] = await Promise.all([
          api.get('/notes'),
          api.get('/courses'),
        ]);
        setNotes(nRes.data);
        setCourses(cRes.data);
        if (nRes.data.length > 0) {
          setActiveNote(nRes.data[0]);
        }
      } catch (e) {
        console.error('Error fetching notes:', e);
      }
    };
    fetchData();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || isGenerating) return;

    setIsGenerating(true);
    try {
      const res = await api.post('/notes/generate', {
        topic: topic.trim(),
        course_id: selectedCourse || undefined,
      });
      setNotes((prev) => [res.data, ...prev]);
      setActiveNote(res.data);
      setTopic('');
    } catch (e) {
      console.error('Error generating notes:', e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublish = async (noteId: string) => {
    try {
      const res = await api.post(`/notes/${noteId}/publish`);
      setNotes((prev) => prev.map((n) => (n.note_id === noteId ? res.data : n)));
      if (activeNote?.note_id === noteId) setActiveNote(res.data);
    } catch (e) {
      console.error('Error publishing note:', e);
    }
  };

  const handleDelete = async (noteId: string) => {
    try {
      await api.delete(`/notes/${noteId}`);
      setNotes((prev) => prev.filter((n) => n.note_id !== noteId));
      if (activeNote?.note_id === noteId) {
        const remaining = notes.filter((n) => n.note_id !== noteId);
        setActiveNote(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (e) {
      console.error('Error deleting note:', e);
    }
  };

  const handleCopy = () => {
    if (!activeNote) return;
    navigator.clipboard.writeText(activeNote.content_markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!activeNote) return;
    const blob = new Blob([activeNote.content_markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNote.title.replace(/[^a-zA-Z0-9]/g, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Generator Banner */}
      <Card className="border-brand-200 bg-gradient-to-r from-campus-card to-brand-50/20 dark:border-brand-900/40 dark:from-dark-card dark:to-brand-950/20">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-5 h-5 text-brand-500" />
            <h2 className="text-base font-bold text-campus-text dark:text-dark-text tracking-tight">
              AI Study Notes & Summary Generator
            </h2>
          </div>
          <p className="text-xs text-campus-muted dark:text-dark-muted mb-4">
            Type any academic topic or concept to generate structured notes with definitions, theoretical depth, formulas, and review questions.
          </p>

          <form onSubmit={handleGenerate} className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <Input
                placeholder="e.g. Scaled Dot-Product Attention & Transformer Encoders..."
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
              />
            </div>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="rounded-lg border border-campus-border bg-campus-card px-3 py-2 text-xs font-medium text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
            >
              <option value="">General Course Material</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              variant="primary"
              isLoading={isGenerating}
              disabled={isGenerating || !topic.trim()}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Generate Notes
            </Button>
          </form>
        </div>
      </Card>

      {/* Main Split View: Saved Notes List vs Reader */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Notes List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-campus-muted dark:text-dark-muted">
              Notes Library ({notes.length})
            </h3>
          </div>

          <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
            {notes.length === 0 ? (
              <Card className="text-center py-8 text-xs text-campus-muted dark:text-dark-muted">
                No notes generated yet. Use the form above to synthesize your first study note.
              </Card>
            ) : (
              notes.map((note) => (
                <div
                  key={note.note_id}
                  onClick={() => setActiveNote(note)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    activeNote?.note_id === note.note_id
                      ? 'border-brand-400 bg-brand-50/50 dark:border-brand-700 dark:bg-brand-950/40 shadow-xs'
                      : 'border-campus-border bg-campus-card hover:border-brand-300 dark:border-dark-border dark:bg-dark-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-bold text-campus-text dark:text-dark-text line-clamp-1">
                      {note.title}
                    </h4>
                    <Badge variant={note.status === 'published' ? 'success' : 'neutral'} size="sm">
                      {note.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-campus-muted dark:text-dark-muted line-clamp-2 mt-1">
                    {note.source_topic || 'Comprehensive Study Notes'}
                  </p>
                  <p className="text-[10px] text-campus-muted dark:text-dark-muted mt-2">
                    {new Date(note.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Active Note Reader */}
        <div className="md:col-span-2">
          {activeNote ? (
            <Card className="space-y-4">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-campus-border dark:border-dark-border">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-campus-text dark:text-dark-text">
                      {activeNote.title}
                    </h2>
                    <Badge variant={activeNote.status === 'published' ? 'success' : 'neutral'}>
                      {activeNote.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-campus-muted dark:text-dark-muted mt-0.5">
                    Topic: {activeNote.source_topic}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={handleCopy} leftIcon={copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDownload} leftIcon={<Download className="w-3.5 h-3.5" />}>
                    Export .MD
                  </Button>
                  {user?.role !== 'student' && activeNote.status !== 'published' && (
                    <Button variant="primary" size="sm" onClick={() => handlePublish(activeNote.note_id)} leftIcon={<CheckCircle className="w-3.5 h-3.5" />}>
                      Approve & Publish
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(activeNote.note_id)} className="text-rose-500 hover:text-rose-700">
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Markdown Content */}
              <div className="prose prose-sm dark:prose-invert max-w-none py-2 text-campus-text dark:text-dark-text leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {activeNote.content_markdown}
                </ReactMarkdown>
              </div>
            </Card>
          ) : (
            <Card className="text-center py-16 text-xs text-campus-muted dark:text-dark-muted">
              Select a note from the library or generate a new one.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
