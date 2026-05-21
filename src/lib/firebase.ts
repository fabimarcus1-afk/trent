import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, FirestoreError } from 'firebase/firestore';

// Firebase configuration from firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyAYF4z1jDUIKLjwlUeCdFCLERKsSo6pigw",
  authDomain: "stylemind-495107.firebaseapp.com",
  projectId: "stylemind-495107",
  storageBucket: "stylemind-495107.firebasestorage.app",
  messagingSenderId: "365605852141",
  appId: "1:365605852141:web:c8cf30060adbd422988de4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Firestore with custom database ID
export const db = getFirestore(app, "ai-studio-3269e9ea-80a7-49a1-8cf0-93dfac90d390");

// Operation types for error handling
export enum OperationType {
  GET = 'GET',
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE'
}

// Error handling helper for Firestore operations
export function handleFirestoreError(
  error: unknown,
  operation: OperationType,
  collection: string
): never {
  const firestoreError = error as FirestoreError;
  
  let message = `Firestore ${operation} error on ${collection}`;
  
  if (firestoreError.code) {
    switch (firestoreError.code) {
      case 'permission-denied':
        message = `Permission denied for ${operation} on ${collection}. Please check your authentication.`;
        break;
      case 'not-found':
        message = `Document not found in ${collection}.`;
        break;
      case 'already-exists':
        message = `Document already exists in ${collection}.`;
        break;
      case 'unavailable':
        message = `Firestore service is temporarily unavailable. Please try again.`;
        break;
      default:
        message = `${operation} failed on ${collection}: ${firestoreError.message}`;
    }
  }
  
  console.error(message, error);
  throw new Error(message);
}

export default app;
