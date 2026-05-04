// Import Firebase
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Config dari Firebase
const firebaseConfig = {
  apiKey: "AIzaSyAXs4I8HoOygllFRo2jrkppD0Wivchucx8",
  authDomain: "e-nilai-f9cf4.firebaseapp.com",
  projectId: "e-nilai-f9cf4",
  storageBucket: "e-nilai-f9cf4.firebasestorage.app",
  messagingSenderId: "221242583287",
  appId: "1:221242583287:web:9481eaad11e08148b00bf2"
};

// Inisialisasi
const app = initializeApp(firebaseConfig);

// 👉 Tambahkan ini
export const db = getFirestore(app);