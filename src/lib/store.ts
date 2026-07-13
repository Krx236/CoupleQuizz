import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AppView = 'onboarding' | 'salon' | 'explorer' | 'inbox' | 'feedback' | 'stats' | 'history' | 'achievements'

export interface User {
  id: string
  name: string
  avatar: string
  coupleId: string
}

export interface Couple {
  id: string
  joinCode: string
}

export interface Question {
  id: string
  text: string
  category: string
}

export interface SentQuestion {
  id: string
  questionId: string
  question: Question
  coupleId: string
  senderId: string
  sender: { id: string; name: string; avatar: string }
  receiverId: string
  receiver: { id: string; name: string; avatar: string }
  status: string
  response?: string
  feedback?: string
  createdAt: string
  updatedAt: string
}

interface AppState {
  // User & Couple
  user: User | null
  couple: Couple | null
  partner: { id: string; name: string; avatar: string; isConnected?: boolean } | null

  // Navigation
  currentView: AppView
  selectedCategory: string | null

  // Questions
  explorerQuestions: Question[]
  inboxQuestions: SentQuestion[]
  feedbackQuestions: SentQuestion[]
  historyQuestions: SentQuestion[]
  mySentQuestions: SentQuestion[]
  pendingCount: number
  feedbackPendingCount: number

  // Answer modal
  answeringQuestion: SentQuestion | null

  // Stats
  stats: any

  // Achievements
  achievements: any[]
  totalAchievements: number
  unlockedCount: number
  showAchievementUnlock: any | null

  // Profile modal
  showProfileModal: boolean

  // Actions
  setUser: (user: User) => void
  setCouple: (couple: Couple) => void
  setPartner: (partner: any) => void
  setView: (view: AppView) => void
  setSelectedCategory: (category: string) => void
  setExplorerQuestions: (questions: Question[]) => void
  setInboxQuestions: (questions: SentQuestion[]) => void
  setFeedbackQuestions: (questions: SentQuestion[]) => void
  setHistoryQuestions: (questions: SentQuestion[]) => void
  setMySentQuestions: (questions: SentQuestion[]) => void
  setPendingCount: (count: number) => void
  setFeedbackPendingCount: (count: number) => void
  setAnsweringQuestion: (question: SentQuestion | null) => void
  setStats: (stats: any) => void
  setAchievements: (achievements: any[]) => void
  setAchievementMeta: (total: number, unlocked: number) => void
  setShowAchievementUnlock: (achievement: any | null) => void
  setShowProfileModal: (show: boolean) => void
  logout: () => void
  removeExplorerQuestion: (id: string) => void
  removeInboxQuestion: (id: string) => void
  removeFeedbackQuestion: (id: string) => void
  updateSentQuestionInAll: (id: string, updates: Partial<SentQuestion>) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      user: null,
      couple: null,
      partner: null,
      currentView: 'onboarding',
      selectedCategory: null,
      explorerQuestions: [],
      inboxQuestions: [],
      feedbackQuestions: [],
      historyQuestions: [],
      mySentQuestions: [],
      pendingCount: 0,
      feedbackPendingCount: 0,
      answeringQuestion: null,
      stats: null,
      achievements: [],
      totalAchievements: 10,
      unlockedCount: 0,
      showAchievementUnlock: null,
      showProfileModal: false,

      setUser: (user) => set({ user }),
      setCouple: (couple) => set({ couple }),
      setPartner: (partner) => set({ partner }),
      setView: (view) => set({ currentView: view }),
      setSelectedCategory: (category) => set({ selectedCategory: category }),
      setExplorerQuestions: (questions) => set({ explorerQuestions: questions }),
      setInboxQuestions: (questions) => set({ inboxQuestions: questions }),
      setFeedbackQuestions: (questions) => set({ feedbackQuestions: questions }),
      setHistoryQuestions: (questions) => set({ historyQuestions: questions }),
      setMySentQuestions: (questions) => set({ mySentQuestions: questions }),
      setPendingCount: (count) => set({ pendingCount: count }),
      setFeedbackPendingCount: (count) => set({ feedbackPendingCount: count }),
      setAnsweringQuestion: (question) => set({ answeringQuestion: question }),
      setStats: (stats) => set({ stats }),
      setAchievements: (achievements) => set({ achievements }),
      setAchievementMeta: (total, unlocked) => set({ totalAchievements: total, unlockedCount: unlocked }),
      setShowAchievementUnlock: (achievement) => set({ showAchievementUnlock: achievement }),
      setShowProfileModal: (show) => set({ showProfileModal: show }),
      logout: () =>
        set({
          user: null,
          couple: null,
          partner: null,
          currentView: 'onboarding',
          selectedCategory: null,
          explorerQuestions: [],
          inboxQuestions: [],
          feedbackQuestions: [],
          historyQuestions: [],
          mySentQuestions: [],
          pendingCount: 0,
          feedbackPendingCount: 0,
          answeringQuestion: null,
          stats: null,
          achievements: [],
          totalAchievements: 10,
          unlockedCount: 0,
          showAchievementUnlock: null,
          showProfileModal: false,
        }),
      removeExplorerQuestion: (id) =>
        set((state) => ({
          explorerQuestions: state.explorerQuestions.filter((q) => q.id !== id),
        })),
      removeInboxQuestion: (id) =>
        set((state) => ({
          inboxQuestions: state.inboxQuestions.filter((q) => q.id !== id),
        })),
      removeFeedbackQuestion: (id) =>
        set((state) => ({
          feedbackQuestions: state.feedbackQuestions.filter((q) => q.id !== id),
        })),
      updateSentQuestionInAll: (id, updates) =>
        set((state) => {
          const update = (arr: SentQuestion[]) =>
            arr.map((q) => (q.id === id ? { ...q, ...updates } : q));
          return {
            inboxQuestions: update(state.inboxQuestions),
            feedbackQuestions: update(state.feedbackQuestions),
            historyQuestions: update(state.historyQuestions),
            mySentQuestions: update(state.mySentQuestions),
          };
        }),
    }),
    {
      name: 'couple-quiz-storage',
      partialize: (state) => ({
        user: state.user,
        couple: state.couple,
        partner: state.partner,
        currentView: state.currentView,
      }),
    }
  )
)
