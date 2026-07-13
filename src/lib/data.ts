import { firestore, document, now } from '@/lib/firebase-admin'

export type UserRecord = { id: string; name: string; avatar: string; coupleId: string }
export type QuestionRecord = { id: string; text: string; category: string }
export type SentQuestionRecord = {
  id: string; questionId: string; coupleId: string; senderId: string; receiverId: string
  status: string; response?: string; feedback?: string; createdAt: string; updatedAt: string
}

export async function getUser(id: string) { return document<UserRecord>(await firestore.collection('users').doc(id).get()) }
export async function getQuestion(id: string) { return document<QuestionRecord>(await firestore.collection('questions').doc(id).get()) }
export async function getSent(id: string) { return document<SentQuestionRecord>(await firestore.collection('sentQuestions').doc(id).get()) }

export async function hydrateSent(sent: SentQuestionRecord) {
  const [question, sender, receiver] = await Promise.all([getQuestion(sent.questionId), getUser(sent.senderId), getUser(sent.receiverId)])
  return { ...sent, question, sender: sender && { id: sender.id, name: sender.name, avatar: sender.avatar }, receiver: receiver && { id: receiver.id, name: receiver.name, avatar: receiver.avatar } }
}

export async function coupleSentQuestions(coupleId: string) {
  const snapshot = await firestore.collection('sentQuestions').where('coupleId', '==', coupleId).get()
  return snapshot.docs.map((item) => document<SentQuestionRecord>(item)!).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function updateSent(id: string, updates: Partial<SentQuestionRecord>) {
  const existing = await getSent(id)
  if (!existing) return null
  const value = { ...updates, updatedAt: now() }
  await firestore.collection('sentQuestions').doc(id).update(value)
  return { ...existing, ...value }
}
