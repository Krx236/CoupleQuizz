import { App, cert, getApps, initializeApp } from 'firebase-admin/app'
import { DocumentSnapshot, Firestore, getFirestore } from 'firebase-admin/firestore'

function getFirebaseApp(): App {
  if (getApps().length) return getApps()[0]
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  if (serviceAccount) return initializeApp({ credential: cert(JSON.parse(serviceAccount)) })
  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
  if (!projectId || !clientEmail || !privateKey) throw new Error('Firebase Admin is not configured. Add FIREBASE_SERVICE_ACCOUNT or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.')
  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) })
}

export const firestore: Firestore = getFirestore(getFirebaseApp())
export const now = () => new Date().toISOString()
export function document<T extends { id: string }>(snapshot: DocumentSnapshot): T | null {
  return snapshot.exists ? ({ id: snapshot.id, ...snapshot.data() } as T) : null
}
