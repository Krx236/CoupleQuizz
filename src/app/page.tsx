'use client';

import { useEffect, useState, useCallback } from 'react';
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
  Users, Zap, Lock
} from 'lucide-react';
import { toast } from 'sonner';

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
          description: data.feedback === 'liked' ? '👍 Ta réponse a été aimée !' : '👎 Ta réponse n\'a pas été aimée.',
        });
        store.updateSentQuestionInAll(data.id, data);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [user?.id, couple?.id]);
}

// =================== SWIPE CARD COMPONENT ===================
function SwipeCard({
  children,
  onSwipeLeft,
  onSwipeRight,
  leftLabel = 'Je passe',
  rightLabel = "J'envoie",
  leftColor = 'bg-gray-500',
  rightColor = 'bg-rose-500',
  disabled = false,
}: {
  children: React.ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  leftLabel?: string;
  rightLabel?: string;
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
        <div className="bg-white/20 backdrop-blur-sm rounded-2xl px-6 py-3 border-2 border-white/40">
          <span className="text-white font-bold text-lg">{leftLabel}</span>
        </div>
      </motion.div>

      {/* Right overlay */}
      <motion.div
        className={`absolute inset-0 ${rightColor} rounded-3xl z-0 flex items-center justify-center p-6`}
        style={{ opacity: rightOpacity }}
      >
        <div className="bg-white/20 backdrop-blur-sm rounded-2xl px-6 py-3 border-2 border-white/40">
          <span className="text-white font-bold text-lg">{rightLabel}</span>
        </div>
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
      setUser(data.user);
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
      setUser(data.user);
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
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <AnimatePresence mode="wait">
          {mode === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              className="text-center space-y-8"
            >
              {/* Logo & Title */}
              <div className="space-y-5">
                <motion.div
                  className="w-28 h-28 mx-auto rounded-[2rem] bg-gradient-to-br from-rose-400 via-pink-400 to-amber-400 flex items-center justify-center shadow-2xl shadow-rose-300/50"
                  animate={{ rotate: [0, 3, -3, 0], scale: [1, 1.03, 1] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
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

              {/* Features */}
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
                    transition={{ delay: 0.3 + i * 0.1 }}
                    className="flex items-center gap-4 text-left bg-card border border-rose-100/50 rounded-2xl px-5 py-3.5 hover:shadow-md hover:border-rose-200 transition-all"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 flex items-center justify-center text-rose-500 shrink-0">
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
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={() => setMode('create')}
                    className="w-full h-14 text-base font-semibold bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 shadow-lg shadow-rose-200/50 rounded-2xl"
                    size="lg"
                  >
                    <Heart className="w-5 h-5 mr-2" />
                    Créer un salon
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    onClick={() => setMode('join')}
                    variant="outline"
                    className="w-full h-14 text-base font-semibold rounded-2xl border-rose-200 hover:bg-rose-50"
                    size="lg"
                  >
                    <Users className="w-5 h-5 mr-2" />
                    Rejoindre un salon
                  </Button>
                </motion.div>
              </div>
            </motion.div>
          )}

          {mode === 'create' && (
            <motion.div
              key="create"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              className="space-y-6"
            >
              <Button
                variant="ghost"
                onClick={() => setMode('landing')}
                className="mb-4"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Retour
              </Button>

              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Créer votre salon</h2>
                <p className="text-muted-foreground text-sm">Choisis un pseudo et on te donne un code à partager.</p>
              </div>

              {!createdCode ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Ton pseudo</label>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Chérie ❤️"
                      className="h-14 rounded-xl text-base"
                      onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                    />
                  </div>
                  <Button
                    onClick={handleCreate}
                    disabled={loading || !name.trim()}
                    className="w-full h-14 text-base font-semibold bg-gradient-to-r from-rose-500 to-pink-500 rounded-2xl"
                  >
                    {loading ? <Skeleton className="h-5 w-32" /> : 'Créer le salon'}
                  </Button>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-6 text-center"
                >
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Partage ce code avec ton/sa partenaire :</p>
                    <div
                      className="flex items-center justify-center gap-3 bg-gradient-to-r from-rose-50 to-pink-50 border-2 border-dashed border-rose-200 rounded-2xl p-6 cursor-pointer"
                      onClick={copyCode}
                    >
                      <span className="text-4xl font-black tracking-[0.3em] text-rose-600 font-mono">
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
              className="space-y-6"
            >
              <Button
                variant="ghost"
                onClick={() => setMode('landing')}
                className="mb-4"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Retour
              </Button>

              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">Rejoindre un salon</h2>
                <p className="text-muted-foreground text-sm">Entre le code que ton partenaire t'a donné.</p>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Ton pseudo</label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Mon Amour 💕"
                    className="h-14 rounded-xl text-base"
                  />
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
                  {loading ? <Skeleton className="h-5 w-32" /> : 'Rejoindre'}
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
  const { user, couple, partner, setView, setSelectedCategory, pendingCount, feedbackPendingCount, setPendingCount, setFeedbackPendingCount, mySentQuestions, setMySentQuestions } = useAppStore();
  const [loading, setLoading] = useState(false);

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
    setSelectedCategory(catKey);
    setView('explorer');
  };

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="pt-6 pb-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black">
              <span className="bg-gradient-to-r from-rose-500 to-amber-500 bg-clip-text text-transparent">
                CoupleQuiz
              </span>
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Salon privé • Code: <span className="font-mono font-bold">{couple?.joinCode}</span></p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              useAppStore.getState().logout();
              toast.success('Déconnecté(e)');
            }}
            className="text-muted-foreground hover:text-destructive"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>

        {/* Couple info */}
        <Card className="bg-gradient-to-r from-rose-50 to-amber-50 border-rose-100">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center text-white font-bold text-sm border-2 border-white z-10">
                  {user?.name?.[0]?.toUpperCase() || '?'}
                </div>
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-bold text-sm border-2 border-white">
                  {partner?.name?.[0]?.toUpperCase() || '?'}
                </div>
              </div>
              <div>
                <p className="font-semibold text-sm">{user?.name} & {partner?.name || 'En attente...'}</p>
                <p className="text-xs text-muted-foreground">Votre salon privé</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-3 mb-6">
        <motion.div whileTap={{ scale: 0.97 }}>
          <Button
            variant="outline"
            className="w-full h-auto p-4 rounded-2xl border-rose-200 hover:bg-rose-50 hover:border-rose-300"
            onClick={() => setView('inbox')}
          >
            <div className="flex items-center gap-3 w-full">
              <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center">
                <Inbox className="w-5 h-5 text-rose-600" />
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

        <motion.div whileTap={{ scale: 0.97 }}>
          <Button
            variant="outline"
            className="w-full h-auto p-4 rounded-2xl border-amber-200 hover:bg-amber-50 hover:border-amber-300"
            onClick={() => setView('feedback')}
          >
            <div className="flex items-center gap-3 w-full">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                <ThumbsUp className="w-5 h-5 text-amber-600" />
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
              transition={{ delay: i * 0.05 }}
              whileTap={{ scale: 0.98 }}
            >
              <Card
                className="cursor-pointer hover:shadow-lg transition-all duration-300 overflow-hidden border-0"
                onClick={() => handleSelectCategory(cat.key)}
              >
                <CardContent className="p-0">
                  <div className={`bg-gradient-to-r ${cat.gradient} p-[1px] rounded-xl`}>
                    <div className="bg-white rounded-[11px] p-4">
                      <div className="flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${cat.gradient} flex items-center justify-center text-2xl shadow-md shrink-0`}>
                          {cat.emoji}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-sm">{cat.label}</h3>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{cat.description}</p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

// =================== EXPLORER VIEW ===================
function ExplorerView() {
  const { user, couple, partner, selectedCategory, explorerQuestions, setExplorerQuestions, removeExplorerQuestion, setView, pendingCount } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const categoryConfig = getCategoryConfig(selectedCategory || 'basiques');

  const loadQuestions = useCallback(async () => {
    if (!user || !couple) return;
    setLoading(true);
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
      }
    } catch {
      toast.error('Erreur d\'envoi');
    } finally {
      setSending(false);
    }
  };

  const currentQuestion = explorerQuestions[0];
  const nextQuestion = explorerQuestions[1];

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <Button variant="ghost" size="icon" onClick={() => setView('salon')} className="rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <span>{categoryConfig.emoji}</span> {categoryConfig.label}
          </h2>
          <p className="text-xs text-muted-foreground">Swipe pour choisir les questions</p>
        </div>
        <Badge variant="secondary" className="rounded-full">
          {explorerQuestions.length} restantes
        </Badge>
      </div>

      {/* Cards */}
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
                leftLabel="Je passe"
                rightLabel="J'envoie"
                leftColor="bg-gray-400"
                rightColor="bg-gradient-to-r from-rose-500 to-pink-500"
                disabled={sending}
              >
                <Card className="w-full h-full rounded-3xl shadow-xl overflow-hidden border border-rose-100/50">
                  <div className={`h-2.5 bg-gradient-to-r ${categoryConfig.gradient}`} />
                  <CardContent className="p-8 flex flex-col items-center justify-center h-full text-center gap-4">
                    <motion.div 
                      className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-50 to-pink-50 flex items-center justify-center text-3xl"
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      {categoryConfig.emoji}
                    </motion.div>
                    <p className="text-xl md:text-2xl font-semibold leading-relaxed">{currentQuestion.text}</p>
                    <div className="flex gap-8 mt-4 text-muted-foreground text-xs font-medium">
                      <span className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5">
                        <X className="w-3.5 h-3.5 text-gray-400" /> Passer
                      </span>
                      <span className="flex items-center gap-2 bg-rose-50 rounded-full px-3 py-1.5 text-rose-500">
                        <Send className="w-3.5 h-3.5" /> Envoyer à {partner?.name || 'partenaire'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </SwipeCard>
            </div>
          </>
        )}
      </div>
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
        toast.info('Question défaussée. C\'est ton droit !');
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
        <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h2 className="font-bold text-lg">Ma Boîte</h2>
          <p className="text-xs text-muted-foreground">Questions de {partner?.name || 'ton partenaire'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <Button
          variant={tab === 'received' ? 'default' : 'outline'}
          className={`rounded-xl flex-1 ${tab === 'received' ? 'bg-rose-500 hover:bg-rose-600' : ''}`}
          onClick={() => setTab('received')}
        >
          <Inbox className="w-4 h-4 mr-2" />
          Reçues
          {pendingCount > 0 && <Badge className="ml-2 bg-white text-rose-500 rounded-full px-1.5">{pendingCount}</Badge>}
        </Button>
        <Button
          variant={tab === 'sent' ? 'default' : 'outline'}
          className={`rounded-xl flex-1 ${tab === 'sent' ? 'bg-amber-500 hover:bg-amber-600' : ''}`}
          onClick={() => setTab('sent')}
        >
          <Send className="w-4 h-4 mr-2" />
          Envoyées
        </Button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      ) : tab === 'received' && inboxQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Heart className="w-12 h-12 text-rose-200 mb-4" />
          <p className="text-muted-foreground font-medium">Pas de questions en attente</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Explore les thèmes pour envoyer des questions !</p>
        </div>
      ) : tab === 'sent' && mySent.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Send className="w-12 h-12 text-amber-200 mb-4" />
          <p className="text-muted-foreground font-medium">Aucune question envoyée</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Commence à explorer !</p>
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
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
                    <div className={`h-1 bg-gradient-to-r ${catConfig.gradient}`} />
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${catConfig.gradient} flex items-center justify-center text-sm`}>
                            {catConfig.emoji}
                          </div>
                          <span className="text-xs font-medium text-muted-foreground">{catConfig.label}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(sq.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>

                      <p className="font-medium">{sq.question.text}</p>

                      {tab === 'received' && (
                        <div className="flex gap-2 pt-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 rounded-xl hover:bg-gray-50 hover:border-gray-300"
                            onClick={() => handleVeto(sq)}
                          >
                            <X className="w-4 h-4 mr-1.5 text-gray-400" />
                            Je ne réponds pas
                          </Button>
                          <Button
                            size="sm"
                            className="flex-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600"
                            onClick={() => handleOpenAnswer(sq)}
                          >
                            <Send className="w-4 h-4 mr-1.5" />
                            Je réponds
                          </Button>
                        </div>
                      )}

                      {tab === 'sent' && (
                        <div className="flex items-center gap-2 pt-1">
                          <Badge
                            variant="secondary"
                            className={`text-xs rounded-full ${
                              sq.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                              sq.status === 'answered' ? 'bg-green-100 text-green-700' :
                              sq.status === 'vetoed' ? 'bg-gray-100 text-gray-500' :
                              sq.status === 'feedback_done' ? 'bg-rose-100 text-rose-700' : ''
                            }`}
                          >
                            {sq.status === 'pending' ? '⏳ En attente' :
                             sq.status === 'answered' ? '💬 Répondu' :
                             sq.status === 'vetoed' ? '🚫 Veto' :
                             sq.status === 'feedback_done' ? (sq.feedback === 'liked' ? '👍 Aimé' : '👎 Pas aimé') : sq.status}
                          </Badge>
                          {sq.response && (
                            <p className="text-sm text-muted-foreground italic flex-1 truncate">"{sq.response}"</p>
                          )}
                        </div>
                      )}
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
            className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`h-2 bg-gradient-to-r ${catConfig.gradient}`} />
            <div className="p-6 space-y-5">
              <div className="text-center space-y-2">
                <span className="text-3xl">{catConfig.emoji}</span>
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
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl h-12"
                  onClick={() => setAnsweringQuestion(null)}
                  disabled={sending}
                >
                  Annuler
                </Button>
                <Button
                  className="flex-1 rounded-xl h-12 bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600"
                  onClick={handleSubmit}
                  disabled={sending || !response.trim()}
                >
                  <Send className="w-4 h-4 mr-2" />
                  Envoyer
                </Button>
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
      }
    } catch {
      toast.error('Erreur');
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3 pt-6 pb-4">
        <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h2 className="font-bold text-lg">Feedback</h2>
          <p className="text-xs text-muted-foreground">Évalue les réponses de {partner?.name || 'ton partenaire'}</p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-2xl" />
          ))}
        </div>
      ) : feedbackQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <ThumbsUp className="w-12 h-12 text-amber-200 mb-4" />
          <p className="text-muted-foreground font-medium">Aucun feedback en attente</p>
          <p className="text-sm text-muted-foreground/60 mt-1">Reviens quand tu auras des réponses à évaluer !</p>
        </div>
      ) : (
        <ScrollArea className="max-h-[calc(100vh-180px)]">
          <div className="space-y-4 pr-2">
            {feedbackQuestions.map((sq, i) => {
              const catConfig = getCategoryConfig(sq.question.category);
              return (
                <motion.div
                  key={sq.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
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
                        <div className="bg-gradient-to-br from-rose-50/80 to-pink-50/80 rounded-2xl p-4 border border-rose-100">
                          <p className="text-sm leading-relaxed">{sq.response}</p>
                        </div>
                      </div>

                      <div className="flex gap-3 pt-1">
                        <motion.div whileTap={{ scale: 0.95 }} className="flex-1">
                          <Button
                            className="w-full h-12 rounded-xl bg-gradient-to-r from-green-400 to-emerald-500 hover:from-green-500 hover:to-emerald-600 text-white"
                            onClick={() => handleFeedback(sq, 'liked')}
                          >
                            <ThumbsUp className="w-4 h-4 mr-2" />
                            J&apos;aime la réponse
                          </Button>
                        </motion.div>
                        <motion.div whileTap={{ scale: 0.95 }} className="flex-1">
                          <Button
                            variant="outline"
                            className="w-full h-12 rounded-xl border-gray-300 hover:bg-gray-50"
                            onClick={() => handleFeedback(sq, 'disliked')}
                          >
                            <ThumbsDown className="w-4 h-4 mr-2 text-gray-400" />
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

  return (
    <div className="max-w-lg mx-auto px-4 pb-24">
      <div className="flex items-center gap-3 pt-6 pb-4">
        <Button variant="ghost" size="icon" onClick={() => useAppStore.getState().setView('salon')} className="rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </Button>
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
                transition={{ delay: i * 0.1 }}
              >
                <Card className="overflow-hidden border-0 shadow-sm">
                  <div className={`h-1 bg-gradient-to-r ${stat.color}`} />
                  <CardContent className="p-4 text-center space-y-2">
                    <div className={`w-10 h-10 mx-auto rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center text-white`}>
                      {stat.icon}
                    </div>
                    <p className="text-3xl font-black">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Feedback breakdown */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-5 space-y-4">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-rose-500" />
                Satisfaction
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Réponses aimées</span>
                  <span className="font-bold text-green-600 flex items-center gap-1">
                    <ThumbsUp className="w-4 h-4" /> {stats.likedCount}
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
                    transition={{ duration: 1, delay: 0.5 }}
                  />
                </div>

                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm text-muted-foreground">Réponses non aimées</span>
                  <span className="font-bold text-gray-500 flex items-center gap-1">
                    <ThumbsDown className="w-4 h-4" /> {stats.dislikedCount}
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
                    transition={{ duration: 1, delay: 0.7 }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Category breakdown */}
          {stats.categoryCounts && Object.keys(stats.categoryCounts).length > 0 && (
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
                                  width: `${(Number(count) / stats.totalSent) * 100}%`,
                                }}
                                transition={{ duration: 0.8, delay: 0.3 }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <p className="text-center text-muted-foreground py-20">Pas encore de statistiques</p>
      )}
    </div>
  );
}

// =================== BOTTOM NAV ===================
function BottomNav() {
  const { currentView, setView, pendingCount, feedbackPendingCount } = useAppStore();

  const tabs = [
    { key: 'salon' as const, icon: <Sparkles className="w-5 h-5" />, label: 'Salon' },
    { key: 'inbox' as const, icon: <Inbox className="w-5 h-5" />, label: 'Boîte', badge: pendingCount },
    { key: 'feedback' as const, icon: <ThumbsUp className="w-5 h-5" />, label: 'Feedback', badge: feedbackPendingCount },
    { key: 'stats' as const, icon: <BarChart3 className="w-5 h-5" />, label: 'Stats' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/80 backdrop-blur-xl border-t border-border">
      <div className="max-w-lg mx-auto flex items-center justify-around h-16 px-2">
        {tabs.map((tab) => {
          const isActive = currentView === tab.key;
          return (
            <motion.button
              key={tab.key}
              onClick={() => setView(tab.key)}
              className="relative flex flex-col items-center gap-0.5 px-4 py-1.5 rounded-xl transition-colors"
              whileTap={{ scale: 0.9 }}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute inset-0 bg-rose-50 rounded-xl"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
              <div className="relative">
                <span className={isActive ? 'text-rose-500' : 'text-muted-foreground'}>{tab.icon}</span>
                {tab.badge && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] font-medium ${isActive ? 'text-rose-500' : 'text-muted-foreground'}`}>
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
        {currentView === 'stats' && <StatsView key="stats" />}
      </AnimatePresence>

      {/* Answer Modal */}
      <AnswerModal />

      {/* Bottom Nav (only when logged in) */}
      {user && currentView !== 'onboarding' && <BottomNav />}
    </main>
  );
}