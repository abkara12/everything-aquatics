// lib/firebase.ts
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDtjCWewm3MPMu0ICosSz80A3-lGs-y8UA",
  authDomain: "everything-aquatics.firebaseapp.com",
  projectId: "everything-aquatics",
  storageBucket: "everything-aquatics.firebasestorage.app",
  messagingSenderId: "373112297224",
  appId: "1:373112297224:web:285f78022319eb9ce33ebd",
  measurementId: "G-SVV2FW6HPH"
};


const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
