import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Send,
  Plus,
  MessageSquare,
  BookOpen,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Check,
  FileText,
  Trash2,
  SlidersHorizontal,
  Bot
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { motion } from 'motion/react';
import api from '../../services/api';

interface Message {
  msg_id: string;
  role: 'user' | 'assistant';
  content: string;
  source_chunks?: string;
  feedback?: string;
  created_at: string;
}

interface Conversation {
  conv_id: string;
  title: string;
  course_id?: string;
  created_at: string;
}

export const ChatPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialCourseId = searchParams.get('course') || '';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>(initialCourseId);
  const [explanationMode, setExplanationMode] = useState<'simple' | 'detailed'>('detailed');
  const [inputContent, setInputContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load conversations & courses
  useEffect(() => {
    const init = async () => {
      try {
        const [cRes, crRes] = await Promise.all([
          api.get('/chat/conversations'),
          api.get('/courses'),
        ]);
        setConversations(cRes.data);
        setCourses(crRes.data);
        if (cRes.data.length > 0) {
          setActiveConvId(cRes.data[0].conv_id);
        } else {
          // Create initial conversation
          handleNewConversation();
        }
      } catch (e) {
        console.error('Error initializing chat:', e);
      }
    };
    init();
  }, []);

  // Load messages when active conversation changes
  useEffect(() => {
    if (!activeConvId) return;
    const fetchMessages = async () => {
      try {
        const res = await api.get(`/chat/conversations/${activeConvId}/messages`);
        setMessages(res.data);
      } catch (e) {
        console.error('Error fetching messages:', e);
      }
    };
    fetchMessages();
  }, [activeConvId]);

  // Scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleNewConversation = async () => {
    try {
      const res = await api.post('/chat/conversations', {
        course_id: selectedCourse || undefined,
        title: 'New Study Session',
      });
      setConversations((prev) => [res.data, ...prev]);
      setActiveConvId(res.data.conv_id);
      setMessages([]);
    } catch (e) {
      console.error('Error creating conversation:', e);
    }
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.delete(`/chat/conversations/${convId}`);
      setConversations((prev) => prev.filter((c) => c.conv_id !== convId));
      if (activeConvId === convId) {
        const remaining = conversations.filter((c) => c.conv_id !== convId);
        if (remaining.length > 0) {
          setActiveConvId(remaining[0].conv_id);
        } else {
          handleNewConversation();
        }
      }
    } catch (e) {
      console.error('Error deleting conversation:', e);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputContent).trim();
    if (!text || isLoading || !activeConvId) return;

    setInputContent('');
    setIsLoading(true);

    // Optimistically add user message
    const tempUserMsg: Message = {
      msg_id: 'temp-' + Date.now(),
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await api.post(`/chat/conversations/${activeConvId}/messages`, {
        content: text,
        course_id: selectedCourse || undefined,
        explanation_mode: explanationMode,
      });

      setMessages((prev) => [...prev.filter((m) => m.msg_id !== tempUserMsg.msg_id), tempUserMsg, res.data]);

      // Update conversation title if needed
      setConversations((prev) =>
        prev.map((c) =>
          c.conv_id === activeConvId && c.title === 'New Study Session'
            ? { ...c, title: text.slice(0, 30) + '...' }
            : c
        )
      );
    } catch (e) {
      console.error('Error sending message:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFeedback = async (msgId: string, feedback: 'helpful' | 'not_helpful') => {
    try {
      await api.post(`/chat/messages/${msgId}/feedback`, { feedback });
      setMessages((prev) =>
        prev.map((m) => (m.msg_id === msgId ? { ...m, feedback } : m))
      );
    } catch (e) {
      console.error('Feedback error:', e);
    }
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const samplePrompts = [
    'Explain the Transformer self-attention mechanism step by step.',
    'What is the difference between RAG and fine-tuning in educational AI?',
    'How does autonomous attendance validation prevent proxy check-ins?',
    'Can you give a practical numerical example of scaled dot-product attention?'
  ];

  return (
    <div className="flex h-[calc(100vh-7.5rem)] gap-5">
      {/* Left Sidebar: Conversations */}
      <div className="w-64 flex flex-col rounded-2xl border border-campus-border bg-campus-card p-3 shadow-subtle dark:border-dark-border dark:bg-dark-card shrink-0">
        <Button
          variant="primary"
          size="sm"
          onClick={handleNewConversation}
          className="w-full mb-3"
          leftIcon={<Plus className="w-4 h-4" />}
        >
          New Study Session
        </Button>

        <p className="text-[11px] font-semibold text-campus-muted dark:text-dark-muted px-2 py-1 uppercase tracking-wider">
          Recent Sessions
        </p>

        <div className="flex-1 overflow-y-auto space-y-1 mt-1 pr-1">
          {conversations.map((c) => (
            <div
              key={c.conv_id}
              onClick={() => setActiveConvId(c.conv_id)}
              className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                activeConvId === c.conv_id
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 font-semibold'
                  : 'text-campus-text/80 hover:bg-campus-subtle dark:text-dark-text/80 dark:hover:bg-dark-subtle'
              }`}
            >
              <div className="flex items-center gap-2 overflow-hidden">
                <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                <span className="truncate">{c.title}</span>
              </div>
              <button
                onClick={(e) => handleDeleteConversation(c.conv_id, e)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-rose-600 transition-opacity"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col rounded-2xl border border-campus-border bg-campus-card shadow-tactile dark:border-dark-border dark:bg-dark-card overflow-hidden">
        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-campus-border bg-campus-subtle/60 dark:border-dark-border dark:bg-dark-subtle/30">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand-500" />
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="rounded-xl border border-campus-border bg-campus-card px-3 py-1.5 text-xs font-medium text-campus-text shadow-subtle focus:outline-none focus:ring-2 focus:ring-brand-500/40 dark:border-dark-border dark:bg-dark-card dark:text-dark-text"
            >
              <option value="">General Academic Context</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-campus-muted dark:text-dark-muted font-medium">Depth Mode:</span>
            <SegmentedTabs<'simple' | 'detailed'>
              layoutId="chat-depth-mode"
              size="sm"
              value={explanationMode}
              onChange={setExplanationMode}
              options={[
                { value: 'simple', label: 'Simple' },
                { value: 'detailed', label: 'Detailed (Academic)' },
              ]}
            />
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center dark:bg-brand-950/40 dark:text-brand-400">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-campus-text dark:text-dark-text">
                  AI Academic Study Assistant
                </h3>
                <p className="text-xs text-campus-muted dark:text-dark-muted mt-1">
                  Ask any doubt, verify course concepts, or request step-by-step breakdowns grounded in your syllabus.
                </p>
              </div>

              <div className="w-full space-y-2 pt-2">
                <p className="text-[11px] font-semibold text-campus-muted dark:text-dark-muted uppercase tracking-wider text-left">
                  Sample prompts:
                </p>
                {samplePrompts.map((p, i) => (
                  <motion.button
                    key={i}
                    whileHover={{ x: 3 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => handleSendMessage(p)}
                    className="w-full text-left p-3 rounded-xl border border-campus-border bg-white text-xs font-medium text-campus-text shadow-subtle hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700 dark:border-dark-border dark:bg-dark-card dark:text-dark-text dark:hover:bg-dark-subtle transition-colors cursor-pointer"
                  >
                    "{p}"
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const isUser = m.role === 'user';
              let citations: string[] = [];
              if (m.source_chunks) {
                try {
                  citations = JSON.parse(m.source_chunks);
                } catch (e) {}
              }

              return (
                <div
                  key={m.msg_id}
                  className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-brand-500 text-white font-medium rounded-br-none shadow-sm'
                        : 'bg-campus-subtle border border-campus-border dark:bg-dark-card dark:border-dark-border dark:text-dark-text rounded-bl-none shadow-subtle'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    ) : (
                      <div className="space-y-3">
                        <div className="prose prose-xs dark:prose-invert max-w-none prose-headings:font-bold prose-h3:text-sm prose-p:my-1 prose-ul:my-1">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {m.content}
                          </ReactMarkdown>
                        </div>

                        {/* Citations */}
                        {citations.length > 0 && (
                          <div className="pt-2 border-t border-campus-border/60 dark:border-dark-border/60">
                            <span className="text-[10px] font-semibold text-campus-muted uppercase tracking-wider block mb-1">
                              Sources & Citations:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {citations.map((c, idx) => (
                                <Badge key={idx} variant="brand" size="sm">
                                  📄 {c}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Assistant Actions: Copy & Feedback */}
                        <div className="flex items-center justify-between pt-2 border-t border-campus-border/60 dark:border-dark-border/60">
                          <button
                            onClick={() => handleCopy(m.content, m.msg_id)}
                            className="flex items-center gap-1 text-[11px] text-campus-muted hover:text-campus-text transition-colors"
                          >
                            {copiedId === m.msg_id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-500">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>

                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-campus-muted mr-1">Helpful?</span>
                            <button
                              onClick={() => handleFeedback(m.msg_id, 'helpful')}
                              className={`p-1 rounded hover:bg-campus-border/50 transition-colors ${
                                m.feedback === 'helpful' ? 'text-emerald-500 font-bold' : 'text-campus-muted'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleFeedback(m.msg_id, 'not_helpful')}
                              className={`p-1 rounded hover:bg-campus-border/50 transition-colors ${
                                m.feedback === 'not_helpful' ? 'text-rose-500 font-bold' : 'text-campus-muted'
                              }`}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex gap-3.5 justify-start">
              <div className="w-8 h-8 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm animate-pulse">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="rounded-2xl rounded-bl-none border border-campus-border bg-campus-subtle p-4 dark:border-dark-border dark:bg-dark-card shadow-subtle flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-brand-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 rounded-full bg-brand-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 rounded-full bg-brand-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                <span className="text-xs text-campus-muted dark:text-dark-muted ml-2">Grounding response in syllabus...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-campus-border bg-campus-card dark:border-dark-border dark:bg-dark-card">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Ask a question or request a topic breakdown..."
              value={inputContent}
              onChange={(e) => setInputContent(e.target.value)}
              disabled={isLoading}
              className="flex-1 rounded-xl border border-campus-border bg-campus-subtle px-4 py-2.5 text-xs text-campus-text focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-dark-border dark:bg-dark-subtle dark:text-dark-text"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!inputContent.trim() || isLoading}
              isLoading={isLoading}
              className="rounded-xl px-4"
              rightIcon={<Send className="w-4 h-4" />}
            >
              Ask
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};
