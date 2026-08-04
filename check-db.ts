import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBDKXrJ6KhB_GGvmtgylBRZt1zH1nAMrSc",
  authDomain: "marmot-meeting.firebaseapp.com",
  projectId: "marmot-meeting",
  storageBucket: "marmot-meeting.firebasestorage.app",
  messagingSenderId: "221775213942",
  appId: "1:221775213942:web:fad603661efbb8e1e7f657",
  measurementId: "G-E94T4FPMZD"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function check() {
  const ref = doc(db, 'meetings', 'CL4GFY');
  const snap = await getDoc(ref);
  console.log(snap.data());
  process.exit(0);
}
check();
