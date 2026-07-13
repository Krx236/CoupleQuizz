'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { motion, AnimatePresence, useMotionValue, useTransform, PanInfo } from 'framer-motion';
import { useAppStore, SentQuestion } from '@/lib/store';
import { CATEGORIES, getCategoryConfig } from '@/lib/categories';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Heart, X, Send, ArrowLeft, Inbox, ThumbsUp, ThumbsDown, Sparkles,
  LogOut, BarChart3, History, Copy, Check, MessageCircle, ChevronRight,
  Shield, Flame, Brain, Target, Coffee, HelpCircle, Eye, EyeOff, RotateCcw,
  Users, Zap, Lock, Moon, Sun, Calendar, Trophy, PartyPopper, AlertTriangle,
  ChevronDown, ChevronUp, Clock, TrendingUp, Star, HeartHandshake, Settings, Gem
} from 'lucide-react';
import { toast } from 'sonner';

// =================== CONSTANTS ===================
const EMOJI_AVATARS = [
  '👩‍❤️‍👨', '💑', '🥂', '💕', '💖', '🌹',
  '😍', '🦋', '🌙', '☀️', '🎯', '🔥',
];

const CATEGORY_QUESTION_COUNTS: Record<string, number> = {
  basiques: 100,
  reflexion: 100,
  philosophiques: 100,
  torrides: 100,
  torrides_promax: 100,
  tu_me_connais_vraiment: 100,
  dilemmes_absurdes: 100,
};

const STREAK_MILESTONES = [3, 7, 14, 30];

const FEATURE_ACCENT_COLORS = [
  'border-l-rose-500',
  'border-l-amber-500',
  'border-l-emerald-500',
  'border-l-violet-500',
];

// =================== HELPERS ===================
function relativeTime(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return "à l'instant";
  if (diffMins < 60) return `il y a ${diffMins}min`;
  if (diffHours < 24) return `il y a ${diffHours}h`;
  if (diffDays < 7) return `il y a ${diffDays}j`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// Check and unlock achievements after significant actions
async function checkAchievements(coupleId: string) {
  try {
    const res = await fetch('/api/achievements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coupleId }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.newlyUnlocked && data.newlyUnlocked.length > 0) {
        const store = useAppStore.getState();
        // Show unlock notification for each new achievement
        data.newlyUnlocked.forEach((a: any, i: number) => {
          setTimeout(() => {
            store.setShowAchievementUnlock(a);
            setTimeout(() => store.setShowAchievementUnlock(null), 3500);
          }, i * 1500);
        });
        // Refresh achievements list
        const achRes = await fetch(`/api/achievements?coupleId=${coupleId}`);
        if (achRes.ok) {
          const achData = await achRes.json();
          store.setAchievements(achData.achievements);
          store.setAchievementMeta(achData.total, achData.totalUnlocked);
        }
      }
    }
  } catch {}
}

// =================== HOOKS ===================
function useSocket() {
  const { user, couple } = useAppStore();

  useEffect(() => {
    if (!user || !couple) return;

    const socket: Socket = io('/?XTransformPort=3004', {
      transports: ['websocket', 'polling'],
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 10000,
    });

    socket.on('connect', () => {
      socket.emit('join-couple', { userId: user!.id, coupleId: couple!.id });
    });

    socket.on('new-question', (data: SentQuestion) => {
      const store = useAppStore.getState();
      if (data.receiverId === user!.id) {
        store.setPendingCount(store.pendingCount + 1);
        toast.info(`Nouvelle question de ${data.sender.name} !`, {
          description: data.question.text.slice(0, 60) + '...',
        });
      }
    });

    socket.on('new-response', (data: SentQuestion) => {
      const store = useAppStore.getState();
      if (data.senderId === user!.id) {
        store.setFeedbackPendingCount(store.feedbackPendingCount + 1);
        toast.info(`Réponse de ${data.receiver.name} !`, {
          description: 'Ta question a reçu une réponse.',
        });
        store.updateSentQuestionInAll(data.id, data);
      }
    });

    socket.on('new-feedback', (data: SentQuestion) => {
      const store = useAppStore.getState();
      if (data.receiverId === user!.id) {
        toast.info(`Feedback de ${data.sender.name} !`, {
          description: data.feedback === 'liked' ? '👍 Ta réponse a été aimée !' : "👎 Ta réponse n'a pas été aimée.",
        });
        store.updateSentQuestionInAll(data.id, data);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [user?.id, couple?.id]);
}

function useDarkMode() {
  const [dark, setDark] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('couple-quiz-dark');
      if (saved === 'true') {
        document.documentElement.classList.add('dark');
        return true;
      }
    }
    return false;
  });

  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [dark]);

  const toggle = useCallback(() => {
    const newDark = !dark;
    setDark(newDark);
    localStorage.setItem('couple-quiz-dark', String(newDark));
    document.documentElement.classList.toggle('dark');
  }, [dark]);

  return { dark, toggle };
}

function useStreak() {
  const [streak, setStreak] = useState(() => {
    if (typeof window === 'undefined') return 0;
    const data = localStorage.getItem('couple-quiz-streak');
    if (data) {
      try {
        const { count, lastDate } = JSON.parse(data);
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        if (lastDate === today || lastDate === yesterday) return count;
      } catch {}
    }
    return 0;
  });
  const [showCelebration, setShowCelebration] = useState(false);
  const milestoneRef = useRef(0);

  const incrementStreak = useCallback(() => {
    const data = localStorage.getItem('couple-quiz-streak');
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    let newCount = 1;
    if (data) {
      try {
        const { count, lastDate } = JSON.parse(data);
        if (lastDate === today) {
          newCount = count;
        } else if (lastDate === yesterday) {
          newCount = count + 1;
        }
      } catch {}
    }
    setStreak(newCount);
    localStorage.setItem('couple-quiz-streak', JSON.stringify({ count: newCount, lastDate: today }));
    if (STREAK_MILESTONES.includes(newCount) && newCount !== milestoneRef.current) {
      milestoneRef.current = newCount;
      setShowCelebration(true);
      setTimeout(() => setShowCelebration(false), 3000);
    }
  }, []);

  return { streak, incrementStreak, showCelebration };
}

function AnimatedCounter({ target, duration = 1.5 }: { target: number; duration?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) return;
    hasAnimated.current = true;
    let startTime: number | null = null;
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setCount(target);
      }
    };
    requestAnimationFrame(animate);
  }, [target, duration]);

  return <span ref={ref}>{count}</span>;
}

// =================== CONFETTI CELEBRATION ===================
function ConfettiCelebration({ show }: { show: boolean }) {
  if (!show) return null;

  const particles = Array.from({ length: 40 }, (_, i) => ({
    id: i,
    x: (Math.random() - 0.5) * 500,
    y: (Math.random() - 0.5) * 500 - 150,
    rotation: Math.random() * 720 - 360,
    color: ['#f43f5e', '#ec4899', '#f59e0b', '#10b981', '#6366f1', '#8b5cf6', '#06b6d4'][Math.floor(Math.random() * 7)],
    size: Math.random() * 10 + 4,
    delay: Math.random() * 0.4,
    borderRadius: Math.random() > 0.5 ? '50%' : '2px',
  }));

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0 }}
          animate={{ x: p.x, y: p.y, rotate: p.rotation, opacity: 0, scale: 1 }}
          transition={{ duration: 2, delay: p.delay, ease: 'easeOut' }}
          className="absolute"
          style={{ width: p.size, height: p.size, backgroundColor: p.color, borderRadius: p.borderRadius }}
        />
      ))}
    </div>
  );
}

// =================== AGE VERIFICATION MODAL ===================
function AgeVerificationModal({ open, onConfirm, onCancel }: { open: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 40 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 40 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="bg-card rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-red-200 dark:border-red-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-2 bg-gradient-to-r from-red-600 to-red-900" />
            <div className="p-6 space-y-5 text-center">
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <AlertTriangle className="w-14 h-14 text-red-500 mx-auto" />
              </motion.div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold">Vérification d&apos;âge</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  ⚠️ Cette catégorie contient du contenu explicite. Confirmez que vous avez 18+ ans.
                </p>
              </div>
              <div className="space-y-3 pt-2">
                <motion.div whileTap={{ scale: 0.97 }}>
                  <Button
                    className="w-full h-12 rounded-2xl bg-gradient-to-r from-red-600 to-red-900 hover:from-red-700 hover:to-red-950 text-white font-semibold"
                    onClick={onConfirm}
                  >
                    <Shield className="w-4 h-4 mr-2" />
                    J&apos;ai 18+ ans, continuer
                  </Button>
                </motion.div>
                <motion.div whileTap={{ scale: 0.97 }}>
                  <Button
                    variant="outline"
                    className="w-full h-12 rounded-2xl border-red-200 hover:bg-red-50 dark:hover:bg-red-950/30"
                    onClick={onCancel}
                  >
                    Retour
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =================== SWIPE CARD COMPONENT ===================
function SwipeCard({
  children,
  onSwipeLeft,
  onSwipeRight,
  leftEmoji = '✕',
  rightEmoji = '💘',
  leftColor = 'bg-gray-500',
  rightColor = 'bg-rose-500',
  disabled = false,
}: {
  children: React.ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  leftEmoji?: string;
  rightEmoji?: string;
  leftColor?: string;
  rightColor?: string;
  disabled?: boolean;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 0, 300], [-18, 0, 18]);
  const leftOpacity = useTransform(x, [-150, -50, 0], [1, 0.5, 0]);
  const rightOpacity = useTransform(x, [0, 50, 150], [0, 0.5, 1]);

  const handleDragEnd = useCallback(
    (_: any, info: PanInfo) => {
      if (disabled) return;
      if (info.offset.x < -120) {
        onSwipeLeft?.();
      } else if (info.offset.x > 120) {
        onSwipeRight?.();
      }
    },
    [disabled, onSwipeLeft, onSwipeRight]
  );

  return (
    <div className="relative w-full h-full touch-none select-none">
      {/* Left overlay */}
      <motion.div
        className={`absolute inset-0 ${leftColor} rounded-3xl z-0 flex items-center justify-center p-6`}
        style={{ opacity: leftOpacity }}
      >
        <motion.div
          className="bg-white/20 backdrop-blur-sm rounded-full w-24 h-24 flex items-center justify-center border-2 border-white/40"
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <span className="text-5xl text-white font-bold">{leftEmoji}</span>
        </motion.div>
      </motion.div>

      {/* Right overlay */}
      <motion.div
        className={`absolute inset-0 ${rightColor} rounded-3xl z-0 flex items-center justify-center p-6`}
        style={{ opacity: rightOpacity }}
      >
        <motion.div
          className="bg-white/20 backdrop-blur-sm rounded-full w-24 h-24 flex items-center justify-center border-2 border-white/40 relative overflow-hidden"
          animate={{ scale: [1, 1.15, 1] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <span className="text-5xl text-white font-bold relative z-10">{rightEmoji}</span>
          {/* Sparkle particles */}
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1.5 h-1.5 bg-white rounded-full"
              animate={{
                x: [0, (Math.random() - 0.5) * 60],
                y: [0, (Math.random() - 0.5) * 60],
                opacity: [0, 1, 0],
                scale: [0, 1, 0],
              }}
              transition={{
                duration: 1.2,
                delay: i * 0.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{
                left: '50%',
                top: '50%',
              }}
            />
          ))}
        </motion.div>
      </motion.div>

      {/* Card */}
      <motion.div
        className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing"
        style={{ x, rotate }}
        drag={disabled ? false : 'x'}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.9}
        onDragEnd={handleDragEnd}
        whileTap={{ scale: 1.02 }}
      >
        {children}
      </motion.div>
    </div>
  );
}

// =================== ONBOARDING VIEW ===================
function OnboardingView() {
  const [mode, setMode] = useState<'landing' | 'create' | 'join'>('landing');
  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('💕');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [createdCode, setCreatedCode] = useState('');
  const { setUser, setCouple, setPartner, setView } = useAppStore();

  const handleCreate = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/couple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erreur lors de la création');
        return;
      }
      const userWithAvatar = { ...data.user, avatar: selectedAvatar };
      setUser(userWithAvatar);
      setCouple(data.couple);
      setCreatedCode(data.joinCode);
      toast.success('Salon créé ! Partage le code avec ton/sa partenaire.');
    } catch {
      toast.error('Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!name.trim() || !code.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/couple', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName: name.trim(), joinCode: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Erreur lors de la jointure');
        return;
      }
      const userWithAvatar = { ...data.user, avatar: selectedAvatar };
      setUser(userWithAvatar);
      setCouple(data.couple);
      // Fetch partner info
      const partnerRes = await fetch(`/api/couple/partner?coupleId=${data.couple.id}&userId=${data.user.id}`);
      if (partnerRes.ok) {
        const partnerData = await partnerRes.json();
        setPartner(partnerData.partner);
      }
      setView('salon');
      toast.success(`Bienvenue ${data.user.name} !`);
    } catch {
      toast.error('Erreur de connexion');
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(createdCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
      {/* Animated background pattern */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              radial-gradient(circle at 20% 30%, rgba(244, 63, 94, 0.07) 0%, transparent 50%),
              radial-gradient(circle at 80% 20%, rgba(236, 72, 153, 0.05) 0%, transparent 50%),
              radial-gradient(circle at 40% 70%, rgba(245, 158, 11, 0.04) 0%, transparent 50%),
              radial-gradient(circle at 70% 60%, rgba(168, 85, 247, 0.04) 0%, transparent 40%)
            `,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(rgba(244, 63, 94, 0.04) 1px, transparent 1px)`,
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      <div className="w-full max-w-md">
        <AnimatePresence mode="wait">
          {mode === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="text-center space-y-8"
            >
              {/* Logo & Title with pulse glow */}
              <div className="space-y-5">
                <motion.div
                  className="w-28 h-28 mx-auto rounded-[2rem] bg-gradient-to-br from-rose-400 via-pink-400 to-amber-400 flex items-center justify-center"
                  animate={{
                    rotate: [0, 3, -3, 0],
                    scale: [1, 1.04, 1],
                    boxShadow: [
                      '0 20px 40px rgba(244, 63, 94, 0.2)',
                      '0 25px 60px rgba(244, 63, 94, 0.4), 0 0 80px rgba(244, 63, 94, 0.15)',
                      '0 20px 40px rgba(244, 63, 94, 0.2)',
                    ],
                  }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Heart className="w-14 h-14 text-white fill-white drop-shadow-lg" />
                </motion.div>
                <div className="space-y-2">
                  <h1 className="text-5xl font-black tracking-tight">
                    <span className="bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 bg-clip-text text-transparent">
                      CoupleQuiz
                    </span>
                  </h1>
                  <p className="text-muted-foreground text-lg max-w-xs mx-auto leading-relaxed">
                    Brisez la routine. Explorez vos pensées. <span className="text-rose-500 font-semibold">Renforcez votre complicité.</span>
                  </p>
                </div>
              </div>

              {/* Features with colored left borders */}
              <div className="space-y-3">
                {[
                  { icon: <Sparkles className="w-5 h-5" />, text: '700+ questions classées par thèmes', desc: '7 ambiances uniques' },
                  { icon: <Zap className="w-5 h-5" />, text: 'Swipe intuitif façon Tinder', desc: 'Envoyez en un geste' },
                  { icon: <Shield className="w-5 h-5" />, text: 'Droit de veto inclus', desc: 'Respectez vos limites' },
                  { icon: <Lock className="w-5 h-5" />, text: 'Salon privé et sécurisé', desc: 'Juste vous deux' },
                ].map((f, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 + i * 0.1, type: 'spring', damping: 20 }}
                    className={`flex items-center gap-4 text-left bg-card border border-border/50 rounded-2xl px-5 py-3.5 hover:shadow-md hover:border-rose-200 dark:hover:border-rose-800 transition-all border-l-4 ${FEATURE_ACCENT_COLORS[i]}`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-950/40 dark:to-pink-950/40 flex items-center justify-center text-rose-500 shrink-0">
                      {f.icon}
                    </div>
                    <div>
                      <span className="text-sm font-semibold">{f.text}</span>
                      <p className="text-xs text-muted-foreground">{f.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Actions */}
              <div className="space-y-3 pt-2">
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}>
                  <Button
                    onClick={() => setMode('create')}
                    className="w-full h-14 text-base font-semibold bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 shadow-lg shadow-rose-200/50 dark:shadow-rose-900/30 rounded-2xl"
                    size="lg"
                  >
                    <Heart className="w-5 h-5 mr-2" />
                    Créer un salon
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }} transition={{ type: 'spring', stiffness: 400, damping: 25 }}>
                  <Button
                    onClick={() => setMode('join')}
                    variant="outline"
                    className="w-full h-14 text-base font-semibold rounded-2xl border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    size="lg"
                  >
                    <Users className="w-5 h-5 mr-2" />
                    Rejoindre un salon
                  </Button>
                </motion.div>
              </div>

              {/* Footer */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1 }}
                className="text-xs text-muted-foreground/60 pt-4"
              >
                Fait avec 💕 pour les couples
              </motion.p>
            </motion.div>
          )}

          {mode === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="space-y-6"
            >
              <Button
                variant="ghost"
                onClick={() => setMode('landing')}
                className="mb-4 rounded-xl"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Retour
              </Button>

              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Créer votre salon</h2>
                <p className="text-muted-foreground text-sm">Choisis un pseudo et un avatar.</p>
              </div>

              {!createdCode ? (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ton pseudo</label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Chérie ❤️"
                      className="h-14 rounded-xl text-base"
                      onKeyDown={(e) => e.key === 'Enter' && name.trim() && handleCreate()}
                    />
                  </div>

                  {/* Avatar Picker */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ton avatar</label>
                    <div className="grid grid-cols-6 gap-2">
                      {EMOJI_AVATARS.map((emoji) => (
                        <motion.button
                          key={emoji}
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                          onClick={() => setSelectedAvatar(emoji)}
                          className={`w-full aspect-square rounded-xl text-2xl flex items-center justify-center transition-all ${
                            selectedAvatar === emoji
                              ? 'bg-rose-100 dark:bg-rose-900/40 ring-2 ring-rose-500 shadow-md shadow-rose-200/50 scale-105'
                              : 'bg-muted/50 hover:bg-muted'
                          }`}
                        >
                          {emoji}
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  <Button
                    onClick={handleCreate}
                    disabled={loading || !name.trim()}
                    className="w-full h-14 text-base font-semibold bg-gradient-to-r from-rose-500 to-pink-500 rounded-2xl"
                  >
                    {loading ? <Skeleton className="h-5 w-32" /> : (
                      <>
                        {selectedAvatar} Créer le salon
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', damping: 20 }}
                  className="space-y-6 text-center"
                >
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Partage ce code avec ton/sa partenaire :</p>
                    <div
                      className="flex items-center justify-center gap-3 bg-gradient-to-r from-rose-50 to-pink-50 dark:from-rose-950/30 dark:to-pink-950/30 border-2 border-dashed border-rose-200 dark:border-rose-800 rounded-2xl p-6 cursor-pointer"
                      onClick={copyCode}
                    >
                      <span className="text-4xl font-black tracking-[0.3em] text-rose-600 dark:text-rose-400 font-mono">
                        {createdCode}
                      </span>
                      <Button variant="ghost" size="icon" className="shrink-0">
                        {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />}
                      </Button>
                    </div>
                    {copied && (
                      <p className="text-green-600 text-sm font-medium">Code copié !</p>
                    )}
                  </div>
                  <Button
                    onClick={() => {
                      setView('salon');
                      toast.success('Bienvenue dans votre salon !');
                    }}
                    className="w-full h-14 text-base font-semibold bg-gradient-to-r from-rose-500 to-pink-500 rounded-2xl"
                  >
                    <Sparkles className="w-5 h-5 mr-2" />
                    Entrer dans le salon
                  </Button>
                </motion.div>
              )}
            </motion.div>
          )}

          {mode === 'join' && (
            <motion.div
              key="join"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="space-y-6"
            >
              <Button
                variant="ghost"
                onClick={() => setMode('landing')}
                className="mb-4 rounded-xl"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Retour
              </Button>

              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Rejoindre un salon</h2>
                <p className="text-muted-foreground text-sm">Entre le code que ton partenaire t&apos;a donné.</p>
              </div>

              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Ton pseudo</label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Mon Amour 💕"
                    className="h-14 rounded-xl text-base"
                  />
                </div>

                {/* Avatar Picker */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Ton avatar</label>
                  <div className="grid grid-cols-6 gap-2">
                    {EMOJI_AVATARS.map((emoji) => (
                      <motion.button
                        key={emoji}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                        onClick={() => setSelectedAvatar(emoji)}
                        className={`w-full aspect-square rounded-xl text-2xl flex items-center justify-center transition-all ${
                          selectedAvatar === emoji
                            ? 'bg-rose-100 dark:bg-rose-900/40 ring-2 ring-rose-500 shadow-md shadow-rose-200/50 scale-105'
                            : 'bg-muted/50 hover:bg-muted'
                        }`}
                      >
                        {emoji}
                      </motion.button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Code du salon</label>
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="XXXXXX"
                    className="h-14 rounded-xl text-base text-center tracking-[0.3em] font-mono text-lg uppercase"
                    maxLength={6}
                    onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
                  />
                </div>
                <Button
                  onClick={handleJoin}
                  disabled={loading || !name.trim() || code.trim().length < 4}
                  className="w-full h-14 text-base font-semibold bg-gradient-to-r from-rose-500 to-pink-500 rounded-2xl"
                >
                  {loading ? <Skeleton className="h-5 w-32" /> : (
                    <>
                      {selectedAvatar} Rejoindre
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// =================== SALON (DASHBOARD) VIEW ===================
function SalonView() {
  const { user, couple, partner, setView, setSelectedCategory, pendingCount, feedbackPendingCount, setPendingCount, setFeedbackPendingCount, mySentQuestions, setMySentQuestions, setShowProfileModal, unlockedCount } = useAppStore();
  const [loading, setLoading] = useState(false);
  const { dark, toggle: toggleDark } = useDarkMode();
  const { streak, showCelebration } = useStreak();
  const [ageModalOpen, setAgeModalOpen] = useState(false);
  const [pendingCategory, setPendingCategory] = useState<string | null>(null);
  const [modeOpen, setModeOpen] = useState(false);

  useEffect(() => {
    if (!user || !couple) return;
    // Fetch partner
    async function loadPartner() {
      try {
        const res = await fetch(`/api/couple/partner?coupleId=${couple.id}&userId=${user.id}`);
        if (res.ok) {
          const data = await res.json();
          useAppStore.getState().setPartner(data.partner);
        }
      } catch {}
    }
    // Fetch pending counts
    async function loadCounts() {
      try {
        const [inboxRes, feedbackRes] = await Promise.all([
          fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=received`),
          fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=feedback_pending`),
        ]);
        if (inboxRes.ok) {
          const data = await inboxRes.json();
          setPendingCount(data.questions.length);
        }
        if (feedbackRes.ok) {
          const data = await feedbackRes.json();
          setFeedbackPendingCount(data.questions.length);
        }
      } catch {}
    }
    loadPartner();
    loadCounts();
  }, [user?.id, couple?.id]);

  const handleSelectCategory = async (catKey: string) => {
    // Age verification for torrides_promax
    if (catKey === 'torrides_promax') {
      setPendingCategory(catKey);
      setAgeModalOpen(true);
      return;
    }
    setSelectedCategory(catKey);
    setView('explorer');
  };

  const handleAgeConfirm = () => {
    setAgeModalOpen(false);
    if (pendingCategory) {
      setSelectedCategory(pendingCategory);
      setView('explorer');
      setPendingCategory(null);
    }
  };

  const handleAgeCancel = () => {
    setAgeModalOpen(false);
    setPendingCategory(null);
  };

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Age Verification Modal */}
      <AgeVerificationModal
        open={ageModalOpen}
        onConfirm={handleAgeConfirm}
        onCancel={handleAgeCancel}
      />

      {/* Confetti Celebration for streak */}
      <ConfettiCelebration show={showCelebration} />

      {/* Header */}
      <div className="pt-6 pb-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black truncate">
                <span className="bg-gradient-to-r from-rose-500 to-amber-500 bg-clip-text text-transparent">
                  CoupleQuiz
                </span>
              </h1>
              {/* Streak Counter */}
              {streak > 0 && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                  className="flex items-center gap-1 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/30 border border-orange-200 dark:border-orange-800 rounded-full px-2.5 py-0.5"
                >
                  <motion.span
                    animate={{ scale: [1, 1.3, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="text-sm"
                  >
                    🔥
                  </motion.span>
                  <span className="text-xs font-bold text-orange-700 dark:text-orange-400">{streak} jours</span>
                </motion.div>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1">Salon privé • Code: <span className="font-mono font-bold">{couple?.joinCode}</span></p>
          </div>
          <div className="flex items-center gap-1">
            {/* Profile settings */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              onClick={() => setShowProfileModal(true)}
              className="w-10 h-10 rounded-xl bg-muted/80 hover:bg-muted flex items-center justify-center text-muted-foreground transition-colors"
            >
              <Settings className="w-5 h-5" />
            </motion.button>
            {/* Achievements */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.85 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              onClick={() => setView('achievements')}
              className="relative w-10 h-10 rounded-xl bg-muted/80 hover:bg-muted flex items-center justify-center text-muted-foreground transition-colors"
            >
              <Trophy className="w-5 h-5" />
              {unlockedCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center"
                >
                  {unlockedCount}
                </motion.span>
              )}
            </motion.button>
            {/* Dark mode toggle */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.85, rotate: 180 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              onClick={toggleDark}
              className="w-10 h-10 rounded-xl bg-muted/80 hover:bg-muted flex items-center justify-center text-muted-foreground transition-colors"
            >
              <AnimatePresence mode="wait">
                {dark ? (
                  <motion.div
                    key="sun"
                    initial={{ rotate: -90, opacity: 0, scale: 0 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: 90, opacity: 0, scale: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  >
                    <Sun className="w-5 h-5" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="moon"
                    initial={{ rotate: -90, opacity: 0, scale: 0 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: 90, opacity: 0, scale: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  >
                    <Moon className="w-5 h-5" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                useAppStore.getState().logout();
                toast.success('Déconnecté(e)');
              }}
              className="text-muted-foreground hover:text-destructive rounded-xl"
            >
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* Couple info with avatars */}
        <Card className="animate-breathe bg-gradient-to-r from-rose-50 to-amber-50 dark:from-rose-950/30 dark:to-amber-950/30 border-rose-100 dark:border-rose-900/50 overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2 cursor-pointer" onClick={() => setShowProfileModal(true)}>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center text-white font-bold text-sm border-2 border-background z-10">
                  {user?.avatar || user?.name?.[0]?.toUpperCase() || '?'}
                </div>
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-bold text-sm border-2 border-background">
                    {partner?.avatar || partner?.name?.[0]?.toUpperCase() || '?'}
                  </div>
                  {/* Pulsing connected dot */}
                  <motion.div
                    className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-background"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{user?.name} & {partner?.name || 'En attente...'}</p>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Votre salon privé</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions with gradient backgrounds */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
          <Button
            variant="outline"
            className="w-full h-auto p-4 rounded-2xl border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/20 bg-gradient-to-br from-rose-50/50 to-transparent dark:from-rose-950/20 dark:to-transparent"
            onClick={() => setView('inbox')}
          >
            <div className="flex items-center gap-3 w-full">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center">
                <Inbox className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-sm">Ma boîte</p>
                <p className="text-xs text-muted-foreground">
                  {pendingCount > 0 ? `${pendingCount} en attente` : 'Tout lu'}
                </p>
              </div>
              {pendingCount > 0 && (
                <Badge className="ml-auto bg-rose-500 text-white rounded-full px-2">{pendingCount}</Badge>
              )}
            </div>
          </Button>
        </motion.div>

        <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
          <Button
            variant="outline"
            className="w-full h-auto p-4 rounded-2xl border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/20 bg-gradient-to-br from-amber-50/50 to-transparent dark:from-amber-950/20 dark:to-transparent"
            onClick={() => setView('feedback')}
          >
            <div className="flex items-center gap-3 w-full">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                <ThumbsUp className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-left">
                <p className="font-semibold text-sm">Feedback</p>
                <p className="text-xs text-muted-foreground">
                  {feedbackPendingCount > 0 ? `${feedbackPendingCount} à évaluer` : 'À jour'}
                </p>
              </div>
              {feedbackPendingCount > 0 && (
                <Badge className="ml-auto bg-amber-500 text-white rounded-full px-2">{feedbackPendingCount}</Badge>
              )}
            </div>
          </Button>
        </motion.div>
      </div>

      {/* Category Grid */}
      <div className="space-y-3">
        <h2 className="font-bold text-lg flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-rose-500" />
          Explorer les thèmes
        </h2>
        <div className="grid gap-3">
          {CATEGORIES.map((cat, i) => (
            <motion.div
              key={cat.key}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, type: 'spring', damping: 20 }}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              transition-duration="0.15"
            >
              <Card
                className="cursor-pointer hover:shadow-lg transition-all duration-300 overflow-hidden border-0"
                onClick={() => handleSelectCategory(cat.key)}
              >
                <CardContent className="p-0">
                  <div className={`bg-gradient-to-r ${cat.gradient} p-[1px] rounded-xl`}>
                    <div className="bg-card rounded-[11px] p-4">
                      <div className="flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${cat.gradient} flex items-center justify-center text-2xl shadow-md shrink-0`}>
                          {cat.emoji}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm">{cat.label}</h3>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{cat.description}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <Badge variant="secondary" className="text-[10px] rounded-full px-2 py-0">
                            {CATEGORY_QUESTION_COUNTS[cat.key] || 100} questions
                          </Badge>
                          <ChevronRight className="w-5 h-5 text-muted-foreground" />
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Mode d'emploi collapsible */}
      <div className="mt-6">
        <motion.div whileTap={{ scale: 0.98 }}>
          <Button
            variant="ghost"
            onClick={() => setModeOpen(!modeOpen)}
            className="w-full justify-between rounded-xl px-4 py-3 text-muted-foreground hover:text-foreground hover:bg-muted/50"
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <HelpCircle className="w-4 h-4" />
              Mode d&apos;emploi
            </span>
            <motion.div
              animate={{ rotate: modeOpen ? 180 : 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            >
              <ChevronDown className="w-4 h-4" />
            </motion.div>
          </Button>
        </motion.div>
        <AnimatePresence>
          {modeOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="overflow-hidden"
            >
              <Card className="mt-2 border-0 bg-muted/30 dark:bg-muted/10">
                <CardContent className="p-4 space-y-3">
                  {[
                    { emoji: '📖', text: 'Choisis un thème et explore les questions en swipant' },
                    { emoji: '💘', text: 'Swipe à droite pour envoyer une question à ton partenaire' },
                    { emoji: '✕', text: 'Swipe à gauche pour passer à la question suivante' },
                    { emoji: '📬', text: 'Reçois les questions dans ta boîte et réponds-y' },
                    { emoji: '👍', text: 'Donne un feedback : aime ou pas la réponse reçue' },
                    { emoji: '🚫', text: 'Tu as le droit de veto : ne réponds pas si tu ne veux pas' },
                    { emoji: '🔥', text: 'Répondez chaque jour pour garder votre série en vie !' },
                  ].map((step, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-start gap-3 text-sm"
                    >
                      <span className="text-base shrink-0 mt-0.5">{step.emoji}</span>
                      <span className="text-muted-foreground">{step.text}</span>
                    </motion.div>
                  ))}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// =================== EXPLORER VIEW ===================
function ExplorerView() {
  const { user, couple, partner, selectedCategory, explorerQuestions, setExplorerQuestions, removeExplorerQuestion, setView, pendingCount } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [totalExplored, setTotalExplored] = useState(0);
  const [showCompletion, setShowCompletion] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const categoryConfig = getCategoryConfig(selectedCategory || 'basiques');

  const loadQuestions = useCallback(async () => {
    if (!user || !couple) return;
    setLoading(true);
    // Ensure partner is loaded
    if (!partner) {
      try {
        const partnerRes = await fetch(`/api/couple/partner?coupleId=${couple.id}&userId=${user.id}`);
        if (partnerRes.ok) {
          const partnerData = await partnerRes.json();
          useAppStore.getState().setPartner(partnerData.partner);
        }
      } catch {}
    }
    try {
      const res = await fetch(
        `/api/questions?category=${selectedCategory}&userId=${user.id}&coupleId=${couple.id}&limit=20`
      );
      const data = await res.json();
      if (data.questions.length === 0) {
        toast.info('Plus de questions disponibles dans cette catégorie !');
        setView('salon');
        return;
      }
      setExplorerQuestions(data.questions);
      setTotalExplored(data.questions.length);
    } catch {
      toast.error('Erreur de chargement');
      setView('salon');
    } finally {
      setLoading(false);
    }
  }, [user?.id, couple?.id, selectedCategory]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  useEffect(() => {
    const remaining = explorerQuestions.length;
    const explored = totalExplored - remaining;
    setSentCount(explored);
    if (totalExplored > 0 && remaining === 0 && !loading) {
      setShowCompletion(true);
    }
  }, [explorerQuestions.length, totalExplored, loading]);

  const handleSwipeRight = async (questionId: string) => {
    if (!user || !couple || !partner) return;
    setSending(true);
    try {
      const res = await fetch('/api/send-question', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId,
          coupleId: couple.id,
          senderId: user.id,
          receiverId: partner.id,
        }),
      });
      if (res.ok) {
        toast.success('Question envoyée ! ✨');
        removeExplorerQuestion(questionId);
        if (couple) checkAchievements(couple.id);
      }
    } catch {
      toast.error("Erreur d'envoi");
    } finally {
      setSending(false);
    }
  };

  const currentQuestion = explorerQuestions[0];
  const nextQuestion = explorerQuestions[1];
  const explored = totalExplored - explorerQuestions.length;
  const progressPct = totalExplored > 0 ? (explored / totalExplored) * 100 : 0;

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <motion.div whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Button variant="ghost" size="icon" onClick={() => setView('salon')} className="rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </motion.div>
        <div className="flex-1 min-w-0">
          <h2 className="font-bold text-lg flex items-center gap-2 truncate">
            <span>{categoryConfig.emoji}</span> {categoryConfig.label}
          </h2>
          <p className="text-xs text-muted-foreground">Swipe pour choisir les questions</p>
        </div>
        <Badge variant="secondary" className="rounded-full shrink-0">
          {explorerQuestions.length} restantes
        </Badge>
      </div>

      {/* Progress bar */}
      {totalExplored > 0 && (
        <div className="mb-4 space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Progression</span>
            <span className="font-medium">{explored} / {totalExplored} questions explorées</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
            <motion.div
              className={`h-full bg-gradient-to-r ${categoryConfig.gradient} rounded-full`}
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            />
          </div>
        </div>
      )}

      {/* Completion Screen */}
      <AnimatePresence>
        {showCompletion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: 'spring', damping: 20 }}
            className="flex flex-col items-center justify-center py-16 text-center space-y-6"
          >
            <ConfettiCelebration show={showCompletion} />
            <motion.div
              animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="text-7xl"
            >
              🎉
            </motion.div>
            <div className="space-y-2">
              <h2 className="text-2xl font-black">Session terminée !</h2>
              <p className="text-muted-foreground">Tu as exploré toutes les questions de cette catégorie.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
              <Card className="bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-950/30 dark:to-pink-950/30 border-0">
                <CardContent className="p-4 text-center">
                  <p className="text-3xl font-black text-rose-500">{sentCount}</p>
                  <p className="text-xs text-muted-foreground mt-1">Envoyées</p>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-gray-50 to-slate-50 dark:from-gray-900/30 dark:to-slate-900/30 border-0">
                <CardContent className="p-4 text-center">
                  <p className="text-3xl font-black text-gray-500">{totalExplored - sentCount}</p>
                  <p className="text-xs text-muted-foreground mt-1">Passées</p>
                </CardContent>
              </Card>
            </div>
            <div className="flex gap-3 pt-2">
              <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
                <Button onClick={loadQuestions} variant="outline" className="rounded-xl">
                  <RotateCcw className="w-4 h-4 mr-2" /> Recharger
                </Button>
              </motion.div>
              <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
                <Button onClick={() => setView('salon')} className="rounded-xl bg-gradient-to-r from-rose-500 to-pink-500">
                  <Sparkles className="w-4 h-4 mr-2" /> Retour au salon
                </Button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cards */}
      {!showCompletion && (
        <div className="relative h-[420px] md:h-[480px]">
          {loading ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="space-y-3 w-4/5">
                <Skeleton className="h-64 w-full rounded-3xl" />
                <p className="text-center text-muted-foreground text-sm">Chargement des questions...</p>
              </div>
            </div>
          ) : explorerQuestions.length === 0 ? (
            <div className="w-full h-full flex flex-col items-center justify-center space-y-4">
              <Sparkles className="w-12 h-12 text-rose-300" />
              <p className="text-muted-foreground text-center">Toutes les questions de cette catégorie ont été envoyées !</p>
              <Button onClick={loadQuestions} variant="outline" className="rounded-xl">
                <RotateCcw className="w-4 h-4 mr-2" /> Recharger
              </Button>
            </div>
          ) : (
            <>
              {/* Third card (far behind) */}
              {explorerQuestions[2] && (
                <div className="absolute inset-0 scale-[0.9] -translate-y-4 opacity-30 pointer-events-none">
                  <Card className="w-full h-full rounded-3xl shadow-md overflow-hidden bg-muted/30" />
                </div>
              )}

              {/* Next card (behind) */}
              {nextQuestion && (
                <div className="absolute inset-0 scale-[0.95] -translate-y-2 opacity-50 pointer-events-none">
                  <Card className="w-full h-full rounded-3xl shadow-lg overflow-hidden">
                    <div className={`h-2 bg-gradient-to-r ${categoryConfig.gradient} opacity-50`} />
                    <CardContent className="p-8 flex items-center justify-center h-full">
                      <p className="text-muted-foreground/50 text-base text-center">{nextQuestion.text.slice(0, 60)}...</p>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Current card (swipeable) */}
              <div className="absolute inset-0">
                <SwipeCard
                  onSwipeLeft={() => {
                    removeExplorerQuestion(currentQuestion.id);
                  }}
                  onSwipeRight={() => handleSwipeRight(currentQuestion.id)}
                  leftEmoji="✕"
                  rightEmoji="💘"
                  leftColor="bg-gray-400"
                  rightColor="bg-gradient-to-r from-rose-500 to-pink-500"
                  disabled={sending}
                >
                  <Card className="w-full h-full rounded-3xl shadow-xl overflow-hidden border border-rose-100/50 dark:border-rose-900/30">
                    <div className={`h-2.5 bg-gradient-to-r ${categoryConfig.gradient}`} />
                    <CardContent className="p-8 flex flex-col items-center justify-center h-full text-center gap-4">
                      <motion.div
                        className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-950/30 dark:to-pink-950/30 flex items-center justify-center text-3xl"
                        animate={{ y: [0, -5, 0] }}
                        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        {categoryConfig.emoji}
                      </motion.div>
                      <p className="text-xl md:text-2xl font-semibold leading-relaxed">{currentQuestion.text}</p>
                      <div className="flex gap-8 mt-4 text-muted-foreground text-xs font-medium">
                        <span className="flex items-center gap-2 bg-muted/80 rounded-full px-3 py-1.5">
                          ✕ Passer
                        </span>
                        <span className="flex items-center gap-2 bg-rose-50 dark:bg-rose-950/30 rounded-full px-3 py-1.5 text-rose-500">
                          💘 Envoyer à {partner?.name || 'partenaire'}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </SwipeCard>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// =================== INBOX VIEW ===================
function InboxView() {
  const { user, couple, partner, inboxQuestions, setInboxQuestions, removeInboxQuestion, pendingCount, setPendingCount, setAnsweringQuestion, setFeedbackPendingCount } = useAppStore();
  const [tab, setTab] = useState<'received' | 'sent'>('received');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user || !couple) return;
    setLoading(true);
    try {
      const [inboxRes, sentRes, feedbackRes] = await Promise.all([
        fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=received`),
        fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=my_sent`),
        fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=feedback_pending`),
      ]);

      if (inboxRes.ok) {
        const data = await inboxRes.json();
        setInboxQuestions(data.questions);
        setPendingCount(data.questions.length);
      }
      if (sentRes.ok) {
        const data = await sentRes.json();
        useAppStore.getState().setMySentQuestions(data.questions);
      }
      if (feedbackRes.ok) {
        const data = await feedbackRes.json();
        setFeedbackPendingCount(data.questions.length);
      }
    } catch {
      toast.error('Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }, [user?.id, couple?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const mySent = useAppStore(s => s.mySentQuestions);

  const handleVeto = async (sq: SentQuestion) => {
    try {
      const res = await fetch('/api/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentQuestionId: sq.id, action: 'veto' }),
      });
      if (res.ok) {
        removeInboxQuestion(sq.id);
        toast.info("Question défaussée. C'est ton droit !");
      }
    } catch {
      toast.error('Erreur');
    }
  };

  const handleOpenAnswer = (sq: SentQuestion) => {
    setAnsweringQuestion(sq);
  };

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <motion.div whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </motion.div>
        <div className="flex-1">
          <h2 className="font-bold text-lg">Ma Boîte</h2>
          <p className="text-xs text-muted-foreground">Questions de {partner?.name || 'ton partenaire'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
          <Button
            variant={tab === 'received' ? 'default' : 'outline'}
            className={`rounded-xl flex-1 ${tab === 'received' ? 'bg-rose-500 hover:bg-rose-600' : ''}`}
            onClick={() => setTab('received')}
          >
            <Inbox className="w-4 h-4 mr-2" />
            Reçues
            {pendingCount > 0 && <Badge className="ml-2 bg-white text-rose-500 rounded-full px-1.5">{pendingCount}</Badge>}
          </Button>
        </motion.div>
        <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
          <Button
            variant={tab === 'sent' ? 'default' : 'outline'}
            className={`rounded-xl flex-1 ${tab === 'sent' ? 'bg-amber-500 hover:bg-amber-600' : ''}`}
            onClick={() => setTab('sent')}
          >
            <Send className="w-4 h-4 mr-2" />
            Envoyées
          </Button>
        </motion.div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : tab === 'received' && inboxQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <div className="relative">
            <Heart className="w-16 h-16 text-rose-200 dark:text-rose-900/50" />
            <motion.div
              className="absolute -top-1 -right-1 text-lg"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              💭
            </motion.div>
          </div>
          <div>
            <p className="text-muted-foreground font-medium">Pas de questions en attente</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Explore les thèmes pour envoyer des questions à ton partenaire !</p>
          </div>
          <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
            <Button variant="outline" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
              <Sparkles className="w-4 h-4 mr-2" /> Explorer les thèmes
            </Button>
          </motion.div>
        </div>
      ) : tab === 'sent' && mySent.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <div className="relative">
            <Send className="w-16 h-16 text-amber-200 dark:text-amber-900/50" />
            <motion.div
              className="absolute -top-1 -right-1 text-lg"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
            >
              ✨
            </motion.div>
          </div>
          <div>
            <p className="text-muted-foreground font-medium">Aucune question envoyée</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Commence à explorer et envoie des questions !</p>
          </div>
        </div>
      ) : (
        <ScrollArea className="max-h-[calc(100vh-220px)]">
          <div className="space-y-3 pr-2">
            {(tab === 'received' ? inboxQuestions : mySent).map((sq, i) => {
              const catConfig = getCategoryConfig(sq.question.category);
              return (
                <motion.div
                  key={sq.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, type: 'spring', damping: 20 }}
                >
                  <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex">
                      {/* Category colored left border */}
                      <div className={`w-1 bg-gradient-to-b ${catConfig.gradient} shrink-0`} />
                      <div className="flex-1">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-1.5">
                                <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${catConfig.gradient} flex items-center justify-center text-sm`}>
                                  {catConfig.emoji}
                                </div>
                                <span className="text-xs font-medium text-muted-foreground">{catConfig.label}</span>
                              </div>
                              <Badge variant="secondary" className="text-[10px] rounded-full px-1.5 py-0">
                                #{i + 1}
                              </Badge>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {new Date(sq.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                            </span>
                          </div>

                          <p className="font-medium">{sq.question.text}</p>

                          {tab === 'received' && (
                            <div className="flex gap-2 pt-1">
                              <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }} className="flex-1">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full rounded-xl hover:bg-gray-50 hover:border-gray-300 dark:hover:bg-gray-900/50"
                                  onClick={() => handleVeto(sq)}
                                >
                                  <X className="w-4 h-4 mr-1.5 text-gray-400" />
                                  Je ne réponds pas
                                </Button>
                              </motion.div>
                              <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }} className="flex-1">
                                <Button
                                  size="sm"
                                  className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600"
                                  onClick={() => handleOpenAnswer(sq)}
                                >
                                  <Send className="w-4 h-4 mr-1.5" />
                                  Je réponds
                                </Button>
                              </motion.div>
                            </div>
                          )}

                          {tab === 'sent' && (
                            <div className="flex items-center gap-2 pt-1">
                              <Badge
                                variant="secondary"
                                className={`text-xs rounded-full ${
                                  sq.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' :
                                  sq.status === 'answered' ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400' :
                                  sq.status === 'vetoed' ? 'bg-gray-100 text-gray-500 dark:bg-gray-800/40 dark:text-gray-400' :
                                  sq.status === 'feedback_done' ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400' : ''
                                }`}
                              >
                                {sq.status === 'pending' ? '⏳ En attente' :
                                 sq.status === 'answered' ? '💬 Répondu' :
                                 sq.status === 'vetoed' ? '🚫 Veto' :
                                 sq.status === 'feedback_done' ? (sq.feedback === 'liked' ? '👍 Aimé' : '👎 Pas aimé') : sq.status}
                              </Badge>
                              {sq.response && (
                                <p className="text-sm text-muted-foreground italic flex-1 truncate">&ldquo;{sq.response}&rdquo;</p>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}

// =================== ANSWER MODAL ===================
function AnswerModal() {
  const { answeringQuestion, setAnsweringQuestion, removeInboxQuestion, setPendingCount, pendingCount, setFeedbackPendingCount, feedbackPendingCount } = useAppStore();
  const [response, setResponse] = useState('');
  const [sending, setSending] = useState(false);

  if (!answeringQuestion) return null;

  const catConfig = getCategoryConfig(answeringQuestion.question.category);

  const handleSubmit = async () => {
    if (!response.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentQuestionId: answeringQuestion.id,
          action: 'answer',
          response: response.trim(),
        }),
      });
      if (res.ok) {
        removeInboxQuestion(answeringQuestion.id);
        setAnsweringQuestion(null);
        setResponse('');
        setPendingCount(Math.max(0, pendingCount - 1));
        toast.success('Réponse envoyée ! Ton partenaire va la lire.');
        if (useAppStore.getState().couple) checkAchievements(useAppStore.getState().couple!.id);
      }
    } catch {
      toast.error('Erreur');
    } finally {
      setSending(false);
    }
  };

  return (
    <AnimatePresence>
      {answeringQuestion && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4"
          onClick={() => !sending && setAnsweringQuestion(null)}
        >
          <motion.div
            initial={{ y: 300, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 300, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="bg-card rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-border/50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`h-2 bg-gradient-to-r ${catConfig.gradient}`} />
            <div className="p-6 space-y-5">
              <div className="text-center space-y-2">
                <motion.span
                  className="text-3xl inline-block"
                  animate={{ y: [0, -5, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  {catConfig.emoji}
                </motion.span>
                <p className="text-xs text-muted-foreground font-medium">{catConfig.label}</p>
              </div>

              <div className="bg-muted/50 rounded-2xl p-4">
                <p className="text-center font-medium">{answeringQuestion.question.text}</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Ta réponse</label>
                <Textarea
                  value={response}
                  onChange={(e) => setResponse(e.target.value)}
                  placeholder="Écris ta réponse ici..."
                  className="min-h-[120px] rounded-xl resize-none text-base"
                  autoFocus
                />
              </div>

              <div className="flex gap-3">
                <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }} className="flex-1">
                  <Button
                    variant="outline"
                    className="w-full rounded-xl h-12"
                    onClick={() => setAnsweringQuestion(null)}
                    disabled={sending}
                  >
                    Annuler
                  </Button>
                </motion.div>
                <motion.div whileTap={{ scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }} className="flex-1">
                  <Button
                    className="w-full rounded-xl h-12 bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600"
                    onClick={handleSubmit}
                    disabled={sending || !response.trim()}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    Envoyer
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =================== FEEDBACK VIEW ===================
function FeedbackView() {
  const { user, couple, partner, feedbackQuestions, setFeedbackQuestions, removeFeedbackQuestion, feedbackPendingCount, setFeedbackPendingCount } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [reactionEmoji, setReactionEmoji] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user || !couple) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=feedback_pending`);
      if (res.ok) {
        const data = await res.json();
        setFeedbackQuestions(data.questions);
        setFeedbackPendingCount(data.questions.length);
      }
    } catch {
      toast.error('Erreur');
    } finally {
      setLoading(false);
    }
  }, [user?.id, couple?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleFeedback = async (sq: SentQuestion, feedback: 'liked' | 'disliked') => {
    setReactionEmoji(feedback === 'liked' ? '👍' : '👎');
    setTimeout(() => setReactionEmoji(null), 800);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sentQuestionId: sq.id, feedback }),
      });
      if (res.ok) {
        removeFeedbackQuestion(sq.id);
        setFeedbackPendingCount(Math.max(0, feedbackPendingCount - 1));
        if (feedback === 'liked') {
          toast.success('👍 Tu as aimé cette réponse !');
        } else {
          toast.info("👎 C'est le début d'un beau débat !");
        }
        if (useAppStore.getState().couple) checkAchievements(useAppStore.getState().couple!.id);
      }
    } catch {
      toast.error('Erreur');
    }
  };

  // Connection meter: count consecutive likes from recent history
  const connectionCount = feedbackQuestions.length; // simplified

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Floating reaction emoji */}
      <AnimatePresence>
        {reactionEmoji && (
          <motion.div
            initial={{ scale: 0, y: 0, opacity: 1 }}
            animate={{ scale: [0, 1.5, 1], y: -60, opacity: [1, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 text-8xl pointer-events-none"
          >
            {reactionEmoji}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <motion.div whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </motion.div>
        <div className="flex-1">
          <h2 className="font-bold text-lg">Feedback</h2>
          <p className="text-xs text-muted-foreground">Évalue les réponses de {partner?.name || 'ton partenaire'}</p>
        </div>
      </div>

      {/* Connection meter */}
      {!loading && feedbackQuestions.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 p-4 rounded-2xl bg-gradient-to-r from-rose-50 to-pink-50 dark:from-rose-950/30 dark:to-pink-950/30 border border-rose-100 dark:border-rose-900/50"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <HeartHandshake className="w-3.5 h-3.5 text-rose-500" />
              Jauge de connexion
            </span>
            <span className="text-xs font-bold text-rose-500">{feedbackQuestions.length} à évaluer</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-rose-400 via-pink-400 to-amber-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(feedbackQuestions.length * 10, 100)}%` }}
              transition={{ duration: 1, type: 'spring', damping: 20 }}
            />
          </div>
        </motion.div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      ) : feedbackQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <div className="relative">
            <ThumbsUp className="w-16 h-16 text-amber-200 dark:text-amber-900/50" />
            <motion.div
              className="absolute -top-2 -right-2 text-lg"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
            >
              ✅
            </motion.div>
          </div>
          <div>
            <p className="text-muted-foreground font-medium">Aucun feedback en attente</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Reviens quand tu auras des réponses à évaluer !</p>
          </div>
        </div>
      ) : (
        <ScrollArea className="max-h-[calc(100vh-280px)]">
          <div className="space-y-4 pr-2">
            {feedbackQuestions.map((sq, i) => {
              const catConfig = getCategoryConfig(sq.question.category);
              return (
                <motion.div
                  key={sq.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, type: 'spring', damping: 20 }}
                >
                  <Card className="overflow-hidden border-0 shadow-sm">
                    <div className={`h-1 bg-gradient-to-r ${catConfig.gradient}`} />
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{catConfig.emoji}</span>
                        <span className="text-xs text-muted-foreground font-medium">{catConfig.label}</span>
                      </div>

                      <div className="bg-muted/50 rounded-2xl p-4">
                        <p className="font-medium text-center">{sq.question.text}</p>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                          <MessageCircle className="w-3.5 h-3.5" /> Réponse de {sq.receiver.name} :
                        </p>
                        <div className="bg-gradient-to-br from-rose-50/80 to-pink-50/80 dark:from-rose-950/20 dark:to-pink-950/20 rounded-2xl p-4 border border-rose-100 dark:border-rose-900/50">
                          <p className="text-sm leading-relaxed">{sq.response}</p>
                        </div>
                      </div>

                      <div className="flex gap-3 pt-1">
                        <motion.div whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }} className="flex-1">
                          <Button
                            className="w-full h-14 rounded-xl bg-gradient-to-r from-green-400 to-emerald-500 hover:from-green-500 hover:to-emerald-600 text-white"
                            onClick={() => handleFeedback(sq, 'liked')}
                          >
                            <motion.span
                              animate={{ scale: [1, 1.15, 1] }}
                              transition={{ duration: 1.5, repeat: Infinity }}
                              className="mr-2 text-lg"
                            >
                              👍
                            </motion.span>
                            J&apos;aime la réponse
                          </Button>
                        </motion.div>
                        <motion.div whileTap={{ scale: 0.92 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }} className="flex-1">
                          <Button
                            variant="outline"
                            className="w-full h-14 rounded-xl border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900/50"
                            onClick={() => handleFeedback(sq, 'disliked')}
                          >
                            <motion.span
                              animate={{ scale: [1, 1.15, 1] }}
                              transition={{ duration: 1.5, repeat: Infinity, delay: 0.5 }}
                              className="mr-2 text-lg"
                            >
                              👎
                            </motion.span>
                            J&apos;aime pas
                          </Button>
                        </motion.div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}

// =================== HISTORY VIEW ===================
function HistoryView() {
  const { user, couple, partner, historyQuestions, setHistoryQuestions } = useAppStore();
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user || !couple) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/inbox?userId=${user.id}&coupleId=${couple.id}&type=completed`);
      if (res.ok) {
        const data = await res.json();
        setHistoryQuestions(data.questions);
      }
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [user?.id, couple?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <motion.div whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </motion.div>
        <div className="flex-1">
          <h2 className="font-bold text-lg">Historique</h2>
          <p className="text-xs text-muted-foreground">Vos échanges passés</p>
        </div>
        {!loading && historyQuestions.length > 0 && (
          <Badge variant="secondary" className="rounded-full">
            {historyQuestions.length}
          </Badge>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : historyQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <div className="relative">
            <Calendar className="w-16 h-16 text-violet-200 dark:text-violet-900/50" />
            <motion.div
              className="absolute -top-1 -right-1 text-lg"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 2, repeat: Infinity, delay: 0.2 }}
            >
              📜
            </motion.div>
          </div>
          <div>
            <p className="text-muted-foreground font-medium">Aucun historique</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Vos échanges complétés apparaîtront ici.</p>
          </div>
        </div>
      ) : (
        <ScrollArea className="max-h-[calc(100vh-180px)]">
          <div className="space-y-0 pr-2">
            {historyQuestions.map((sq, i) => {
              const catConfig = getCategoryConfig(sq.question.category);
              const isLast = i === historyQuestions.length - 1;
              return (
                <motion.div
                  key={sq.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04, type: 'spring', damping: 20 }}
                  className="relative flex gap-4"
                >
                  {/* Timeline line + category dot */}
                  <div className="flex flex-col items-center shrink-0">
                    {/* Category gradient dot */}
                    <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${catConfig.gradient} flex items-center justify-center text-sm shadow-md z-10`}>
                      {catConfig.emoji}
                    </div>
                    {/* Timeline line */}
                    {!isLast && (
                      <div className="w-0.5 flex-1 bg-gradient-to-b from-muted to-transparent my-1" />
                    )}
                  </div>

                  {/* Content card */}
                  <div className={`flex-1 ${!isLast ? 'pb-5' : 'pb-2'}`}>
                    <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex">
                        <div className={`w-1 bg-gradient-to-b ${catConfig.gradient} shrink-0`} />
                        <CardContent className="p-4 space-y-2.5 flex-1">
                          {/* Top row: time + status badge */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              {relativeTime(sq.createdAt)}
                            </div>
                            <Badge
                              variant="secondary"
                              className={`text-[10px] rounded-full px-2 py-0 ${
                                sq.status === 'feedback_done' && sq.feedback === 'liked' ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400' :
                                sq.status === 'feedback_done' && sq.feedback === 'disliked' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400' :
                                sq.status === 'vetoed' ? 'bg-gray-100 text-gray-500 dark:bg-gray-800/40 dark:text-gray-400' :
                                'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400'
                              }`}
                            >
                              {sq.status === 'feedback_done' && sq.feedback === 'liked' && '👍 Aimé'}
                              {sq.status === 'feedback_done' && sq.feedback === 'disliked' && '👎 Pas aimé'}
                              {sq.status === 'vetoed' && '🚫 Vetoé'}
                            </Badge>
                          </div>

                          {/* Question */}
                          <p className="font-medium text-sm leading-snug">{sq.question.text}</p>

                          {/* Response if answered */}
                          {sq.response && (
                            <div className="bg-muted/50 rounded-xl p-3 mt-1">
                              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                                <MessageCircle className="w-3 h-3" />
                                {sq.senderId === user?.id ? `Réponse de ${sq.receiver.name}` : `Ta réponse`}
                              </p>
                              <p className="text-sm text-foreground/80 line-clamp-2">&ldquo;{sq.response}&rdquo;</p>
                            </div>
                          )}
                        </CardContent>
                      </div>
                    </Card>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}

// =================== STATS VIEW ===================
function StatsView() {
  const { user, couple } = useAppStore();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!couple) return;
    fetch(`/api/stats?coupleId=${couple.id}`)
      .then((r) => r.json())
      .then((data) => setStats(data))
      .catch(() => toast.error('Erreur'))
      .finally(() => setLoading(false));
  }, [couple?.id]);

  // Couple strength calculation
  const getCoupleStrength = () => {
    if (!stats) return { level: 0, label: 'Débutants', color: 'from-gray-400 to-gray-500', message: 'Commencez à explorer ensemble !' };
    const total = (stats.totalSent || 0) + (stats.totalAnswered || 0) + (stats.totalFeedbackDone || 0);
    if (total >= 100) return { level: 100, label: 'Légende du couple', color: 'from-amber-400 via-rose-400 to-purple-500', message: 'Vous êtes en feu ! 🔥 Une vraie légende !' };
    if (total >= 50) return { level: 80, label: 'Couple solide', color: 'from-rose-400 to-pink-500', message: 'Votre couple est une forteresse ! 💪' };
    if (total >= 30) return { level: 60, label: 'Bonne dynamique', color: 'from-emerald-400 to-teal-500', message: 'Belle dynamique, continuez ! 🌟' };
    if (total >= 10) return { level: 40, label: 'En développement', color: 'from-sky-400 to-cyan-500', message: 'Vous êtes sur la bonne voie ! 🚀' };
    return { level: 20, label: 'Débutants', color: 'from-gray-400 to-gray-500', message: 'Commencez à explorer ensemble ! ✨' };
  };

  const strength = getCoupleStrength();

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      <div className="flex items-center gap-3 pt-6 pb-4">
        <motion.div whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </motion.div>
        <div className="flex-1">
          <h2 className="font-bold text-lg">Statistiques</h2>
          <p className="text-xs text-muted-foreground">L&apos;activité de votre couple</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : stats ? (
        <div className="space-y-4">
          {/* Couple Strength Meter */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', damping: 20 }}
          >
            <Card className="overflow-hidden border-0 shadow-sm">
              <div className={`h-1.5 bg-gradient-to-r ${strength.color}`} />
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4 text-rose-500" />
                    Force du couple
                  </h3>
                  <Badge className={`bg-gradient-to-r ${strength.color} text-white border-0 rounded-full`}>
                    <Trophy className="w-3 h-3 mr-1" />
                    {strength.label}
                  </Badge>
                </div>
                <div className="w-full bg-muted rounded-full h-4 overflow-hidden">
                  <motion.div
                    className={`h-full bg-gradient-to-r ${strength.color} rounded-full`}
                    initial={{ width: 0 }}
                    animate={{ width: `${strength.level}%` }}
                    transition={{ duration: 1.5, type: 'spring', damping: 20, delay: 0.2 }}
                  />
                </div>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  className="text-sm text-center text-muted-foreground font-medium"
                >
                  {strength.message}
                </motion.p>
              </CardContent>
            </Card>
          </motion.div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Questions envoyées', value: stats.totalSent, icon: <Send className="w-5 h-5" />, color: 'from-rose-400 to-pink-500' },
              { label: 'Réponses reçues', value: stats.totalAnswered, icon: <MessageCircle className="w-5 h-5" />, color: 'from-amber-400 to-orange-500' },
              { label: 'Vetos', value: stats.totalVetoed, icon: <Shield className="w-5 h-5" />, color: 'from-gray-400 to-gray-500' },
              { label: 'Feedbacks', value: stats.totalFeedbackDone, icon: <ThumbsUp className="w-5 h-5" />, color: 'from-emerald-400 to-teal-500' },
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1, type: 'spring', damping: 20 }}
                whileHover={{ scale: 1.03 }}
              >
                <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
                  <div className={`h-1 bg-gradient-to-r ${stat.color}`} />
                  <CardContent className="p-4 text-center space-y-2">
                    <div className={`w-10 h-10 mx-auto rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center text-white`}>
                      {stat.icon}
                    </div>
                    <p className="text-3xl font-black">
                      <AnimatedCounter target={stat.value || 0} duration={1.5} />
                    </p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Feedback breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, type: 'spring', damping: 20 }}
          >
            <Card className="border-0 shadow-sm">
              <CardContent className="p-5 space-y-4">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-rose-500" />
                  Satisfaction
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Réponses aimées</span>
                    <span className="font-bold text-green-600 dark:text-green-400 flex items-center gap-1">
                      <ThumbsUp className="w-4 h-4" /> <AnimatedCounter target={stats.likedCount || 0} duration={1} />
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-green-400 to-emerald-500 rounded-full"
                      initial={{ width: 0 }}
                      animate={{
                        width: stats.totalFeedbackDone > 0
                          ? `${(stats.likedCount / stats.totalFeedbackDone) * 100}%`
                          : '0%',
                      }}
                      transition={{ duration: 1, delay: 0.5, type: 'spring', damping: 20 }}
                    />
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-muted-foreground">Réponses non aimées</span>
                    <span className="font-bold text-gray-500 flex items-center gap-1">
                      <ThumbsDown className="w-4 h-4" /> <AnimatedCounter target={stats.dislikedCount || 0} duration={1} />
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-gray-400 to-gray-500 rounded-full"
                      initial={{ width: 0 }}
                      animate={{
                        width: stats.totalFeedbackDone > 0
                          ? `${(stats.dislikedCount / stats.totalFeedbackDone) * 100}%`
                          : '0%',
                      }}
                      transition={{ duration: 1, delay: 0.7, type: 'spring', damping: 20 }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Category breakdown */}
          {stats.categoryCounts && Object.keys(stats.categoryCounts).length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, type: 'spring', damping: 20 }}
            >
              <Card className="border-0 shadow-sm">
                <CardContent className="p-5 space-y-4">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Par catégorie
                  </h3>
                  <div className="space-y-2">
                    {Object.entries(stats.categoryCounts)
                      .sort(([, a], [, b]) => (b as number) - (a as number))
                      .map(([cat, count]) => {
                        const catCfg = getCategoryConfig(cat);
                        return (
                          <div key={cat} className="flex items-center gap-3">
                            <span className="text-lg">{catCfg.emoji}</span>
                            <div className="flex-1">
                              <div className="flex justify-between mb-1">
                                <span className="text-xs font-medium">{catCfg.label}</span>
                                <span className="text-xs text-muted-foreground">{count as number}</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                                <motion.div
                                  className={`h-full bg-gradient-to-r ${catCfg.gradient} rounded-full`}
                                  initial={{ width: 0 }}
                                  animate={{
                                    width: `${(Number(count) / Math.max(stats.totalSent, 1)) * 100}%`,
                                  }}
                                  transition={{ duration: 0.8, delay: 0.3, type: 'spring', damping: 20 }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <BarChart3 className="w-16 h-16 text-rose-200 dark:text-rose-900/50" />
          <p className="text-muted-foreground font-medium">Pas encore de statistiques</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Commencez à échanger pour voir vos stats !</p>
        </div>
      )}
    </div>
  );
}

// =================== ACHIEVEMENT UNLOCK NOTIFICATION ===================
function AchievementUnlockNotification() {
  const { showAchievementUnlock } = useAppStore();

  return (
    <AnimatePresence>
      {showAchievementUnlock && (
        <motion.div
          initial={{ y: -120, opacity: 0, scale: 0.8 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -120, opacity: 0, scale: 0.8 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className="fixed top-4 left-4 right-4 z-[60] mx-auto max-w-sm"
        >
          <div className="bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 rounded-2xl p-4 shadow-2xl shadow-amber-200/50 dark:shadow-amber-900/30 border border-amber-300 dark:border-amber-700">
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ rotate: [0, -10, 10, -10, 0], scale: [1, 1.2, 1] }}
                transition={{ duration: 0.6, repeat: 2 }}
                className="w-14 h-14 rounded-xl bg-white/30 backdrop-blur-sm flex items-center justify-center text-3xl shrink-0"
              >
                {showAchievementUnlock.emoji}
              </motion.div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-amber-900 dark:text-amber-100 uppercase tracking-wide">Succès débloqué !</p>
                <p className="font-bold text-amber-950 dark:text-white truncate">{showAchievementUnlock.title}</p>
                <p className="text-xs text-amber-800/80 dark:text-amber-200/80 truncate">{showAchievementUnlock.description}</p>
              </div>
              <Gem className="w-6 h-6 text-amber-900/50 dark:text-amber-200/50 shrink-0" />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =================== PROFILE SETTINGS MODAL ===================
function ProfileSettingsModal() {
  const { showProfileModal, user } = useAppStore();
  if (!showProfileModal || !user) return null;
  return <ProfileSettingsModalInner key={showProfileModal ? 'open' : 'closed'} />;
}

function ProfileSettingsModalInner() {
  const { user, couple, showProfileModal, setShowProfileModal, setUser } = useAppStore();
  const [editName, setEditName] = useState(user?.name || '');
  const [editAvatar, setEditAvatar] = useState(user?.avatar || '💕');
  const [saved, setSaved] = useState(false);

  if (!user || !couple) return null;

  const handleSave = () => {
    if (editName.trim()) {
      const updated = { ...user, name: editName.trim(), avatar: editAvatar };
      setUser(updated);
      setSaved(true);
      setTimeout(() => {
        setShowProfileModal(false);
        setSaved(false);
      }, 1000);
    }
  };

  return (
    <AnimatePresence>
      {showProfileModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center p-4"
          onClick={() => !saved && setShowProfileModal(false)}
        >
          <motion.div
            initial={{ y: 300, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 300, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="bg-card rounded-3xl w-full max-w-md overflow-hidden shadow-2xl border border-border/50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-2 bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500" />
            <div className="p-6 space-y-5">
              <div className="text-center space-y-2">
                <motion.div
                  className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center text-4xl shadow-lg"
                  animate={{ scale: saved ? [1, 1.15, 1] : 1 }}
                  transition={{ duration: 0.4 }}
                >
                  {editAvatar}
                </motion.div>
                <h3 className="text-xl font-bold">Mon profil</h3>
                <p className="text-xs text-muted-foreground">Modifie ton pseudo et ton avatar</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Pseudo</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-12 rounded-xl text-base"
                  disabled={saved}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Avatar</label>
                <div className="grid grid-cols-6 gap-2">
                  {EMOJI_AVATARS.map((emoji) => (
                    <motion.button
                      key={emoji}
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => !saved && setEditAvatar(emoji)}
                      className={`w-full aspect-square rounded-xl text-2xl flex items-center justify-center transition-all ${
                        editAvatar === emoji
                          ? 'bg-rose-100 dark:bg-rose-900/40 ring-2 ring-rose-500 shadow-md scale-105'
                          : 'bg-muted/50 hover:bg-muted'
                      }`}
                    >
                      {emoji}
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Code du salon</label>
                <div className="flex items-center gap-3 bg-muted/50 rounded-xl p-3">
                  <span className="text-2xl font-black tracking-[0.3em] text-rose-600 dark:text-rose-400 font-mono flex-1 text-center">
                    {couple.joinCode}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground text-center">Partage ce code avec ton partenaire</p>
              </div>

              <div className="flex gap-3">
                <motion.div whileTap={{ scale: 0.95 }} className="flex-1">
                  <Button
                    variant="outline"
                    className="w-full rounded-xl h-12"
                    onClick={() => setShowProfileModal(false)}
                    disabled={saved}
                  >
                    Annuler
                  </Button>
                </motion.div>
                <motion.div whileTap={{ scale: 0.95 }} className="flex-1">
                  <Button
                    className="w-full rounded-xl h-12 bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600"
                    onClick={handleSave}
                    disabled={saved || !editName.trim()}
                  >
                    {saved ? <><Check className="w-4 h-4 mr-2" /> Sauvé !</> : <><Sparkles className="w-4 h-4 mr-2" /> Sauvegarder</>}
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =================== ACHIEVEMENTS VIEW ===================
function AchievementsView() {
  const { couple, achievements, setAchievements, totalAchievements, unlockedCount, setAchievementMeta } = useAppStore();
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!couple) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/achievements?coupleId=${couple.id}`);
      if (res.ok) {
        const data = await res.json();
        setAchievements(data.achievements);
        setAchievementMeta(data.total, data.totalUnlocked);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, [couple?.id]);

  useEffect(() => { loadData(); }, [loadData]);

  const progressPct = totalAchievements > 0 ? (unlockedCount / totalAchievements) * 100 : 0;

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <motion.div whileTap={{ scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}>
          <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </motion.div>
        <div className="flex-1">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            Succès
          </h2>
          <p className="text-xs text-muted-foreground">{unlockedCount} / {totalAchievements} débloqués</p>
        </div>
        <Badge className="bg-gradient-to-r from-amber-400 to-amber-500 text-white border-0 rounded-full">
          <Star className="w-3 h-3 mr-1" />
          {Math.round(progressPct)}%
        </Badge>
      </div>

      {/* Progress bar */}
      {!loading && (
        <div className="mb-5">
          <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 1.2, type: 'spring', damping: 20 }}
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {achievements.map((ach: any, i: number) => (
            <motion.div
              key={ach.key}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06, type: 'spring', damping: 20 }}
              whileHover={{ scale: ach.unlocked ? 1.03 : 1 }}
              whileTap={{ scale: 0.97 }}
            >
              <Card
                className={`overflow-hidden border-0 transition-all duration-300 ${
                  ach.unlocked
                    ? 'shadow-md bg-gradient-to-br from-amber-50/80 to-yellow-50/80 dark:from-amber-950/30 dark:to-yellow-950/30'
                    : 'opacity-50 grayscale'
                }`}
              >
                <CardContent className="p-4 text-center space-y-2.5 relative">
                  {/* Unlock glow */}
                  {ach.unlocked && (
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-200/20 to-transparent pointer-events-none" />
                  )}
                  <motion.div
                    className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center text-3xl relative z-10 ${
                      ach.unlocked
                        ? 'bg-gradient-to-br from-amber-100 to-yellow-100 dark:from-amber-900/40 dark:to-yellow-900/40 shadow-sm'
                        : 'bg-muted/80'
                    }`}
                    animate={ach.unlocked ? { scale: [1, 1.05, 1] } : {}}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    {ach.unlocked ? ach.emoji : <Lock className="w-5 h-5 text-muted-foreground" />}
                  </motion.div>
                  <div className="relative z-10">
                    <p className="font-bold text-sm">{ach.title}</p>
                    <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">{ach.description}</p>
                  </div>
                  {ach.unlocked && ach.unlockedAt && (
                    <p className="text-[10px] text-amber-600/60 dark:text-amber-400/60 relative z-10">
                      {new Date(ach.unlockedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                    </p>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

// =================== BOTTOM NAV ===================
function BottomNav() {
  const { currentView, setView, pendingCount, feedbackPendingCount } = useAppStore();
  const [tappedKey, setTappedKey] = useState<string | null>(null);

  const tabs = [
    { key: 'salon' as const, icon: <Sparkles className="w-5 h-5" />, label: 'Salon' },
    { key: 'inbox' as const, icon: <Inbox className="w-5 h-5" />, label: 'Boîte', badge: pendingCount },
    { key: 'feedback' as const, icon: <ThumbsUp className="w-5 h-5" />, label: 'Feedback', badge: feedbackPendingCount },
    { key: 'history' as const, icon: <Calendar className="w-5 h-5" />, label: 'Historique' },
    { key: 'stats' as const, icon: <BarChart3 className="w-5 h-5" />, label: 'Stats' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 nav-glass bg-background/80 backdrop-blur-2xl border-t border-border/50 shadow-[0_-4px_30px_rgba(0,0,0,0.05)]">
      <div className="max-w-lg mx-auto flex items-center justify-around h-16 px-1">
        {tabs.map((tab) => {
          const isActive = currentView === tab.key;
          const isTapped = tappedKey === tab.key;
          return (
            <motion.button
              key={tab.key}
              onClick={() => {
                setView(tab.key);
                setTappedKey(tab.key);
                setTimeout(() => setTappedKey(null), 200);
              }}
              className="relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors min-w-0 flex-1"
            >
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute inset-0 bg-rose-50 dark:bg-rose-950/30 rounded-xl"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
              <div className="relative">
                <motion.div
                  animate={{
                    scale: isActive ? 1.15 : (isTapped ? 0.8 : 1),
                  }}
                  transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                >
                  <span className={isActive ? 'text-rose-500' : 'text-muted-foreground'}>{tab.icon}</span>
                </motion.div>
                {tab.badge && tab.badge > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1.5 -right-2.5 w-4.5 h-4.5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center"
                  >
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </motion.span>
                )}
              </div>
              <span className={`text-[10px] font-medium transition-colors ${isActive ? 'text-rose-500' : 'text-muted-foreground'}`}>
                {tab.label}
              </span>
            </motion.button>
          );
        })}
      </div>
      {/* Safe area for mobile */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}

// =================== MAIN PAGE ===================
export default function HomePage() {
  const { currentView, user } = useAppStore();

  useSocket();

  return (
    <main className="min-h-screen bg-background">
      <AnimatePresence mode="wait">
        {currentView === 'onboarding' && <OnboardingView key="onboarding" />}
        {currentView === 'salon' && <SalonView key="salon" />}
        {currentView === 'explorer' && <ExplorerView key="explorer" />}
        {currentView === 'inbox' && <InboxView key="inbox" />}
        {currentView === 'feedback' && <FeedbackView key="feedback" />}
        {currentView === 'history' && <HistoryView key="history" />}
        {currentView === 'stats' && <StatsView key="stats" />}
        {currentView === 'achievements' && <AchievementsView key="achievements" />}
      </AnimatePresence>

      {/* Answer Modal */}
      <AnswerModal />

      {/* Profile Settings Modal */}
      <ProfileSettingsModal />

      {/* Achievement Unlock Notification */}
      <AchievementUnlockNotification />

      {/* Bottom Nav (only when logged in) */}
      {user && currentView !== 'onboarding' && <BottomNav />}
    </main>
  );
}