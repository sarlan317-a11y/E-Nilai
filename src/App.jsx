import React, { useState, useEffect } from 'react';

import { db } from "./firebase";
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  doc, 
  updateDoc, 
  deleteDoc,
  query,
  getDocs,
  writeBatch,
  where,
  setDoc
} from 'firebase/firestore';

import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged,
  signOut
} from 'firebase/auth';
import { 
  Users, 
  GraduationCap, 
  Home as HomeIcon, 
  Plus, 
  Trash2, 
  Calculator,
  BookOpen,
  ChevronDown,
  X,
  Save,
  CheckCircle2,
  Edit3,
  Table as TableIcon,
  Printer,
  BarChart3,
  AlertTriangle,
  FileDown,
  Settings,
  LogOut,
  Info,
  ShieldAlert,
  User as UserIcon,
  Lock,
  UserPlus,
  Key,
  ShieldCheck,
  LogIn,
  Eye,
  EyeOff
} from 'lucide-react';

const auth = getAuth();
const appId = "penilaian-kelas-6";

const SUBJECTS = [
  "PAI",
  "Pendidikan Pancasila",
  "Bahasa Indonesia",
  "Matematika",
  "IPAS",
  "Seni",
  "PJOK",
  "Bahasa Inggris"
];

const APP_VERSION = "3.1.0-Admin (Sarlan)";

export default function App() {
  const [user, setUser] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [currentUserData, setCurrentUserData] = useState(null);
  const [loginData, setLoginData] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('home');
  const [selectedSubject, setSelectedSubject] = useState(SUBJECTS[0]);
  const [students, setStudents] = useState([]);
  const [appUsers, setAppUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null); 
  const [newStudent, setNewStudent] = useState({ name: '', nisn: '', gender: 'Laki-laki' });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [tempScores, setTempScores] = useState({
    smt1: 0, smt2: 0, smt3: 0, smt4: 0, smt5: 0, us: 0
  });

  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'Guru' });
  const [showAddUser, setShowAddUser] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

useEffect(() => {
  if (localStorage.getItem("login") === "true") {
    setIsLoggedIn(true);
  }
}, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth error:", error);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    
    const loadScript = (src) => {
      return new Promise((resolve) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = () => resolve(true);
        document.head.appendChild(script);
      });
    };

    const loadAllScripts = async () => {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js');
    };
    
    loadAllScripts();

    return () => unsubscribe();
  }, []);

  // Fungsi untuk memastikan akun admin default ada di database
  const ensureAdminAccount = async () => {
    try {
      const q = query(
        collection(db, 'artifacts', appId, 'public', 'data', 'app_users'),
        where('username', '==', 'admin@gmail.com')
      );
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'app_users'), {
          username: 'admin@gmail.com',
          password: 'admin10',
          role: 'Admin',
          createdAt: new Date().toISOString()
        });
      }
    } catch (err) {
      console.error("Gagal inisialisasi admin:", err);
    }
  };

  useEffect(() => {
    if (!user) return;
    
    ensureAdminAccount();

    const qStudents = query(collection(db, 'artifacts', appId, 'public', 'data', 'students'));
    const unsubStudents = onSnapshot(qStudents, (snapshot) => {
      const studentData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setStudents(studentData.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
      setLoading(false);
    }, (err) => console.error(err));

    const qUsers = query(collection(db, 'artifacts', appId, 'public', 'data', 'app_users'));
    const unsubUsers = onSnapshot(qUsers, (snapshot) => {
      const userData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAppUsers(userData);
    }, (err) => console.error(err));

    return () => {
      unsubStudents();
      unsubUsers();
    };
  }, [user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      // Cek hardcoded admin terlebih dahulu untuk kecepatan atau backup
      if (loginData.username === 'admin@gmail.com' && loginData.password === 'admin10') {
        setCurrentUserData({ username: 'admin@gmail.com', role: 'Admin' });
        setIsLoggedIn(true);
	localStorage.setItem("login", "true");
        showNotification("Berhasil masuk sebagai Admin!");
        setAuthLoading(false);
        return;
      }

      const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'app_users'));
      const querySnapshot = await getDocs(q);
      const allUsers = querySnapshot.docs.map(doc => doc.data());
      
      const foundUser = allUsers.find(
        u => u.username === loginData.username && u.password === loginData.password
      );

      if (foundUser) {
        setCurrentUserData(foundUser);
        setIsLoggedIn(true);
        showNotification(`Selamat datang, ${foundUser.username}!`);
      } else {
        showNotification("Username atau Password salah", "error");
      }
    } catch (error) {
      showNotification("Terjadi kesalahan saat login", "error");
    } finally {
      setAuthLoading(false);
    }
  };

const handleLogout = () => {
  localStorage.removeItem("login");
  setIsLoggedIn(false);
};

  const handleResetDatabase = async () => {
    if (pinInput !== '0000') {
      setPinError(true);
      setTimeout(() => setPinError(false), 2000);
      return;
    }

    try {
      setLoading(true);
      const q = query(collection(db, 'artifacts', appId, 'public', 'data', 'students'));
      const snapshot = await getDocs(q);
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
      setShowResetModal(false);
      setPinInput('');
      setLoading(false);
      showNotification("Database berhasil direset sepenuhnya!");
      setActiveTab('home');
    } catch (error) {
      setLoading(false);
      showNotification("Gagal mereset database", "error");
    }
  };

  const addStudent = async (e) => {
    e.preventDefault();
    if (!newStudent.name || !newStudent.nisn) return;
    const initialScores = {};
    SUBJECTS.forEach(sub => {
      initialScores[sub] = { smt1: 0, smt2: 0, smt3: 0, smt4: 0, smt5: 0, us: 0 };
    });
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'students'), {
        name: newStudent.name.toUpperCase(),
        nisn: newStudent.nisn,
        gender: newStudent.gender,
        subjectScores: initialScores,
        createdAt: new Date().toISOString()
      });
      setNewStudent({ name: '', nisn: '', gender: 'Laki-laki' });
      showNotification("Siswa berhasil ditambahkan!");
    } catch (error) {
      showNotification("Gagal menambahkan siswa", "error");
    }
  };

  const deleteStudent = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'students', deleteConfirm.id));
      showNotification(`Data ${deleteConfirm.name} berhasil dihapus`, "success");
      setDeleteConfirm(null);
    } catch (error) {
      showNotification("Gagal menghapus data", "error");
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'app_users'), {
        ...newUser,
        createdAt: new Date().toISOString()
      });
      setNewUser({ username: '', password: '', role: 'Guru' });
      setShowAddUser(false);
      showNotification("Pengguna baru berhasil ditambahkan!");
    } catch (error) {
      showNotification("Gagal menambahkan pengguna", "error");
    }
  };

  const deleteUser = async (id) => {
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'app_users', id));
      showNotification("Pengguna dihapus");
    } catch (error) {
      showNotification("Gagal menghapus pengguna", "error");
    }
  };

  const openScoreModal = (student) => {
    setEditingStudent(student);
    const currentScores = student.subjectScores?.[selectedSubject] || { smt1: 0, smt2: 0, smt3: 0, smt4: 0, smt5: 0, us: 0 };
    setTempScores({
      smt1: currentScores.smt1 || 0,
      smt2: currentScores.smt2 || 0,
      smt3: currentScores.smt3 || 0,
      smt4: currentScores.smt4 || 0,
      smt5: currentScores.smt5 || 0,
      us: currentScores.us || 0
    });
    setIsModalOpen(true);
  };

  const saveScore = async () => {
    if (!editingStudent) return;
    try {
      const studentRef = doc(db, 'artifacts', appId, 'public', 'data', 'students', editingStudent.id);
      await updateDoc(studentRef, {
        [`subjectScores.${selectedSubject}`]: {
          smt1: parseFloat(tempScores.smt1) || 0,
          smt2: parseFloat(tempScores.smt2) || 0,
          smt3: parseFloat(tempScores.smt3) || 0,
          smt4: parseFloat(tempScores.smt4) || 0,
          smt5: parseFloat(tempScores.smt5) || 0,
          us: parseFloat(tempScores.us) || 0
        }
      });
      setIsModalOpen(false);
      setEditingStudent(null);
      showNotification(`Nilai ${selectedSubject} berhasil disimpan!`);
    } catch (error) {
      showNotification("Gagal menyimpan nilai", "error");
    }
  };

  const calculateAverageSmt = (s) => {
    if (!s) return 0;
    const total = (parseFloat(s.smt1) || 0) + (parseFloat(s.smt2) || 0) + (parseFloat(s.smt3) || 0) + (parseFloat(s.smt4) || 0) + (parseFloat(s.smt5) || 0);
    return total / 5;
  };

  const calculateFinal = (s) => {
    if (!s) return 0;
    const avgSmt = calculateAverageSmt(s);
    const usValue = parseFloat(s.us) || 0;
    return (avgSmt * 0.7) + (usValue * 0.3);
  };

  const getProcessedRecapData = () => {
    const data = students.map(student => {
      let totalNA = 0;
      const subjectNAs = SUBJECTS.map(sub => {
        const na = calculateFinal(student.subjectScores?.[sub]);
        totalNA += na;
        return na;
      });
      const average = totalNA / SUBJECTS.length;
      return { ...student, subjectNAs, totalNA, average };
    });
    const sorted = [...data].sort((a, b) => b.totalNA - a.totalNA);
    return data.map(student => {
      const rank = sorted.findIndex(s => s.id === student.id) + 1;
      return { ...student, rank };
    });
  };

  const exportToPDF = () => {
    const jsPDFLib = window.jspdf;
    if (!jsPDFLib) return;
    const { jsPDF } = jsPDFLib;
    const doc = new jsPDF('l', 'mm', 'a4');
    const data = getProcessedRecapData();
    doc.setFontSize(16);
    doc.text('REKAPITULASI NILAI AKHIR KELAS 6', 148.5, 15, { align: 'center' });
    const headers = [['No', 'Nama Siswa', 'NISN', 'JK', ...SUBJECTS, 'JML', 'RATA', 'RANK']];
    const body = data.map((s, index) => [
      index + 1, s.name, s.nisn, s.gender === 'Laki-laki' ? 'L' : 'P',
      ...s.subjectNAs.map(na => na === 0 ? '-' : na.toFixed(2)),
      s.totalNA === 0 ? '-' : s.totalNA.toFixed(2),
      s.average === 0 ? '-' : s.average.toFixed(2),
      s.totalNA === 0 ? '-' : s.rank
    ]);
    doc.autoTable({
      head: headers, body: body, startY: 30, theme: 'grid', styles: { fontSize: 7 },
      headStyles: { fillColor: [37, 99, 235] }
    });
    doc.save(`Rekap_Nilai_Kelas6_${Date.now()}.pdf`);
  };

  const exportLeggerPDF = () => {
    const jsPDFLib = window.jspdf;
    if (!jsPDFLib) return;
    const { jsPDF } = jsPDFLib;
    const doc = new jsPDF('l', 'mm', 'a4');
    doc.setFontSize(14);
    doc.text('LEGGER RINCIAN NILAI KELAS 6', 148.5, 15, { align: 'center' });
    const headers = [['No', 'Nama Siswa', 'Mapel', 'S1', 'S2', 'S3', 'S4', 'S5', 'R-Smt', 'US', 'NA']];
    let body = [];
    students.forEach((s, index) => {
      SUBJECTS.forEach((sub, subIdx) => {
        const sc = s.subjectScores?.[sub] || { smt1: 0, smt2: 0, smt3: 0, smt4: 0, smt5: 0, us: 0 };
        body.push([
          subIdx === 0 ? index + 1 : '', subIdx === 0 ? s.name : '', sub,
          sc.smt1, sc.smt2, sc.smt3, sc.smt4, sc.smt5,
          calculateAverageSmt(sc).toFixed(2), sc.us, calculateFinal(sc).toFixed(2)
        ]);
      });
    });
    doc.autoTable({
      head: headers, body: body, startY: 25, theme: 'grid', styles: { fontSize: 6.5 },
      headStyles: { fillColor: [79, 70, 229] }
    });
    doc.save(`Legger_Rincian_${Date.now()}.pdf`);
  };

  // Login Page UI
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 font-['Inter',sans-serif]">
        <div className="w-full max-w-[1000px] bg-white rounded-[3rem] shadow-2xl overflow-hidden flex flex-col md:flex-row min-h-[600px] border border-slate-100">
          <div className="w-full md:w-1/2 bg-blue-600 p-12 text-white flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-[-10%] right-[-10%] w-64 h-64 bg-blue-400/20 rounded-full blur-3xl"></div>
            <div className="absolute bottom-[-10%] left-[-10%] w-64 h-64 bg-indigo-400/20 rounded-full blur-3xl"></div>
            
            <div className="relative z-10">
              <div className="bg-white/20 w-16 h-16 rounded-2xl flex items-center justify-center mb-8 backdrop-blur-md">
                <GraduationCap size={40} className="text-white" />
              </div>
              <h1 className="text-4xl font-black leading-tight mb-4 tracking-tighter">
                E-Nilai <br /><span className="text-blue-200">Kelas 6 SD</span>
              </h1>
              <p className="text-blue-100 text-lg opacity-80 leading-relaxed max-w-sm font-medium">
                Sistem pengolahan nilai Ijazah yang efisien, akurat, dan mudah digunakan untuk Bapak/Ibu Guru.
              </p>
            </div>

            <div className="relative z-10 pt-12">
              <div className="flex gap-2 mb-6">
                <div className="w-2 h-2 bg-white rounded-full"></div>
                <div className="w-2 h-2 bg-white/30 rounded-full"></div>
                <div className="w-2 h-2 bg-white/30 rounded-full"></div>
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-200">Versi {APP_VERSION}</p>
            </div>
          </div>

          <div className="w-full md:w-1/2 p-12 md:p-16 flex flex-col justify-center">
            <div className="mb-10">
              <h2 className="text-3xl font-black text-slate-800 mb-2">Selamat Datang!</h2>
              <p className="text-slate-400 font-medium">Silakan masuk untuk mengelola data nilai.</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Username / Email</label>
                <div className="relative">
                  <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400">
                    <UserIcon size={20} />
                  </div>
                  <input 
                    type="text" 
                    placeholder="admin@gmail.com" 
                    className="w-full bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white outline-none rounded-2xl py-4 pl-14 pr-6 transition-all font-medium"
                    value={loginData.username}
                    onChange={(e) => setLoginData({...loginData, username: e.target.value})}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">Password</label>
                <div className="relative">
                  <div className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400">
                    <Lock size={20} />
                  </div>
                  <input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="admin10" 
                    className="w-full bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white outline-none rounded-2xl py-4 pl-14 pr-14 transition-all font-medium"
                    value={loginData.password}
                    onChange={(e) => setLoginData({...loginData, password: e.target.value})}
                    required
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <button 
                type="submit" 
                disabled={authLoading}
                className="w-full bg-blue-600 text-white font-black py-5 rounded-2xl shadow-xl shadow-blue-100 hover:bg-blue-700 active:scale-[0.98] transition-all flex items-center justify-center gap-3 mt-4 disabled:opacity-70"
              >
                {authLoading ? (
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <>
                    <span>MASUK SEKARANG</span>
                    <LogIn size={20} />
                  </>
                )}
              </button>
            </form>

            <div className="mt-12 pt-8 border-t border-slate-100 flex flex-col gap-4">
              <div className="flex items-center gap-3 text-slate-400">
                <div className="h-[1px] flex-1 bg-slate-100"></div>
                <span className="text-[10px] font-black uppercase tracking-widest">Akses Cepat</span>
                <div className="h-[1px] flex-1 bg-slate-100"></div>
              </div>
              
              <button 
                onClick={() => { setIsLoggedIn(true); setCurrentUserData({ username: 'Peninjau', role: 'Guest' }); }}
                className="w-full py-4 rounded-2xl border-2 border-slate-100 text-slate-500 font-bold hover:bg-slate-50 hover:border-slate-200 transition-all flex items-center justify-center gap-2"
              >
                Mode Tamu (Read-Only)
              </button>
            </div>
          </div>
        </div>
        
        {notification && (
          <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-3 px-8 py-4 rounded-full shadow-2xl animate-in slide-in-from-bottom-4 duration-300 ${notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
            {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
            <p className="font-bold text-sm">{notification.message}</p>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-['Inter',sans-serif] text-slate-900">
      
      {notification && (
        <div className={`fixed top-6 right-6 z-[200] flex items-center gap-3 px-6 py-4 rounded-2xl shadow-2xl animate-in slide-in-from-top-4 duration-300 ${notification.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'}`}>
          {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
          <p className="font-bold text-sm">{notification.message}</p>
        </div>
      )}

      {deleteConfirm && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-sm rounded-[2rem] shadow-2xl p-8 text-center">
            <div className="bg-orange-100 text-orange-600 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle size={32} />
            </div>
            <h3 className="text-xl font-black text-slate-800 mb-2">Hapus Siswa?</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">Anda akan menghapus data <span className="font-bold text-slate-800">{deleteConfirm.name}</span>.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirm(null)} className="flex-1 px-6 py-3 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200">Batal</button>
              <button onClick={deleteStudent} className="flex-1 px-6 py-3 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 shadow-lg shadow-red-100">Ya, Hapus</button>
            </div>
          </div>
        </div>
      )}

      {showResetModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="bg-white w-full max-w-sm rounded-[2.5rem] shadow-2xl p-10 text-center animate-in zoom-in-90 duration-300">
            <div className="bg-red-100 text-red-600 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <ShieldAlert size={40} />
            </div>
            <h3 className="text-2xl font-black text-slate-800 mb-2">Keamanan PIN</h3>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">Masukkan PIN admin untuk mereset seluruh data database.</p>
            <div className="relative mb-8">
              <input type="password" maxLength="4" placeholder="••••" className={`w-full text-center text-4xl tracking-[1rem] py-4 rounded-2xl border-4 focus:ring-0 focus:outline-none transition-all ${pinError ? 'border-red-500 bg-red-50' : 'border-slate-100 bg-slate-50 focus:border-blue-500'}`} value={pinInput} onChange={(e) => setPinInput(e.target.value)} />
            </div>
            <div className="flex flex-col gap-3">
              <button onClick={handleResetDatabase} disabled={pinInput.length < 4} className="w-full py-4 rounded-2xl bg-red-600 text-white font-black text-lg shadow-xl shadow-red-100 disabled:opacity-50">KONFIRMASI RESET</button>
              <button onClick={() => { setShowResetModal(false); setPinInput(''); }} className="w-full py-4 rounded-2xl bg-slate-100 text-slate-500 font-bold">Batal</button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-0 w-full bg-white border-t border-slate-200 md:top-0 md:left-0 md:w-64 md:h-full md:border-r md:border-t-0 p-4 z-50 shadow-lg md:shadow-none flex flex-col">
        <div className="hidden md:flex items-center gap-3 mb-8 px-2">
          <div className="bg-blue-600 p-2 rounded-lg">
            <GraduationCap className="text-white w-6 h-6" />
          </div>
          <h1 className="font-bold text-xl tracking-tight text-slate-800">E-Nilai</h1>
        </div>

        <div className="mb-6 px-2 hidden md:block">
           <div className="bg-slate-50 p-4 rounded-2xl border flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-black">
                {currentUserData?.username?.charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="font-black text-[10px] text-slate-700 truncate">{currentUserData?.username}</p>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{currentUserData?.role}</p>
              </div>
           </div>
        </div>
        
        <nav className="flex md:flex-col justify-around md:justify-start gap-1 overflow-x-auto md:overflow-visible no-scrollbar">
          <NavButton active={activeTab === 'home'} onClick={() => setActiveTab('home')} icon={<HomeIcon size={20} />} label="Home" />
          <NavButton active={activeTab === 'data'} onClick={() => setActiveTab('data')} icon={<Users size={20} />} label="Data Siswa" />
          <NavButton active={activeTab === 'nilai'} onClick={() => setActiveTab('nilai')} icon={<Calculator size={20} />} label="Input Nilai" />
          <NavButton active={activeTab === 'legger'} onClick={() => setActiveTab('legger')} icon={<TableIcon size={20} />} label="Legger" />
          <NavButton active={activeTab === 'rekap'} onClick={() => setActiveTab('rekap')} icon={<BarChart3 size={20} />} label="Rekap Akhir" />
          <NavButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon={<Settings size={20} />} label="Pengaturan" />
        </nav>

        <div className="mt-auto pt-4 hidden md:block">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 p-4 rounded-2xl text-red-500 font-bold hover:bg-red-50 transition-colors group">
            <LogOut size={20} className="group-hover:translate-x-1 transition-transform" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </div>

      <main className="pb-32 md:pb-8 md:pl-72 p-4 md:p-8">
        {activeTab === 'home' && (
          <div className="space-y-6">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-bold text-slate-800 tracking-tight">Halo, {currentUserData?.username.split('@')[0]}! 👋</h2>
                <p className="text-slate-500 mt-1">Kelola nilai Ijazah siswa kelas 6 dengan mudah.</p>
              </div>
              <div className="bg-white px-4 py-2 rounded-xl border flex items-center gap-2 text-slate-500 text-xs font-bold">
                <ShieldCheck size={14} className="text-emerald-500" />
                Login as: <span className="text-slate-800">{currentUserData?.role}</span>
              </div>
            </header>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatsCard title="Total Siswa" value={students.length} icon={<Users className="text-blue-600" />} />
              <StatsCard title="Mapel" value={SUBJECTS.length} icon={<BookOpen className="text-indigo-500" />} />
              <StatsCard title="Akses Pengguna" value={appUsers.length} icon={<ShieldCheck className="text-green-500" />} />
            </div>
            
            <div className="bg-blue-600 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden group">
               <div className="absolute top-[-20%] right-[-10%] w-48 h-48 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all duration-500"></div>
               <h3 className="text-2xl font-bold mb-3 relative z-10">Siap Cetak Rekap?</h3>
               <p className="opacity-90 text-sm mb-6 max-w-lg relative z-10">Data nilai akhir akan diolah secara otomatis berdasarkan pembobotan (Rapor 70% + US 30%).</p>
               <button onClick={() => setActiveTab('rekap')} className="bg-white text-blue-600 px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider hover:shadow-lg hover:bg-blue-50 active:scale-95 transition-all relative z-10">
                 REKAP SEKARANG
               </button>
            </div>
          </div>
        )}

        {activeTab === 'data' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Manajemen Siswa</h2>
            <form onSubmit={addStudent} className="bg-white p-6 rounded-2xl border grid grid-cols-1 md:grid-cols-4 gap-4 items-end shadow-sm">
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Nama Lengkap</label>
                <input type="text" placeholder="BUDI SANTOSO" className="w-full px-4 py-3 rounded-xl border bg-slate-50 focus:border-blue-500 outline-none" value={newStudent.name} onChange={(e) => setNewStudent({...newStudent, name: e.target.value})} required />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">NISN</label>
                <input type="text" placeholder="10 Digit NISN" className="w-full px-4 py-3 rounded-xl border bg-slate-50 focus:border-blue-500 outline-none" value={newStudent.nisn} onChange={(e) => setNewStudent({...newStudent, nisn: e.target.value})} required />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 ml-1">Jenis Kelamin</label>
                <select className="w-full px-4 py-3 rounded-xl border bg-slate-50 focus:border-blue-500 outline-none" value={newStudent.gender} onChange={(e) => setNewStudent({...newStudent, gender: e.target.value})}>
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>
              <button type="submit" className="bg-blue-600 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-blue-700 active:scale-95 transition-all">Tambah Siswa</button>
            </form>
            <div className="bg-white rounded-2xl border overflow-hidden shadow-sm">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b">
                  <tr>
                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">Siswa</th>
                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase">NISN</th>
                    <th className="px-6 py-4 text-xs font-black text-slate-400 uppercase text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {students.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-700">{student.name}</td>
                      <td className="px-6 py-4 font-mono text-slate-500">{student.nisn}</td>
                      <td className="px-6 py-4 text-right">
                        <button onClick={() => setDeleteConfirm(student)} className="p-2 text-slate-300 hover:text-red-500"><Trash2 size={18} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'nilai' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-2xl font-bold">Input Nilai: {selectedSubject}</h2>
              <select className="px-6 py-3 rounded-xl border-2 border-blue-100 font-black bg-white text-blue-600 focus:border-blue-500 outline-none" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
                {SUBJECTS.map(sub => <option key={sub} value={sub}>{sub}</option>)}
              </select>
            </div>
            <div className="bg-white rounded-3xl border overflow-x-auto shadow-sm">
                <table className="w-full text-left min-w-[800px]">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase">Siswa</th>
                      <th className="px-6 py-5 text-center text-xs font-black text-slate-400 uppercase">Avg Rapor (70%)</th>
                      <th className="px-6 py-5 text-center text-xs font-black text-slate-400 uppercase">US (30%)</th>
                      <th className="px-6 py-5 text-center text-xs font-black text-slate-400 uppercase">NA (Nilai Akhir)</th>
                      <th className="px-6 py-5 text-right text-xs font-black text-slate-400 uppercase">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {students.map((student) => {
                      const scores = student.subjectScores?.[selectedSubject] || { us: 0 };
                      const avg = calculateAverageSmt(scores).toFixed(2);
                      const final = calculateFinal(scores).toFixed(2);
                      return (
                        <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-slate-700">{student.name}</td>
                          <td className="px-6 py-4 text-center font-medium text-slate-600">{avg}</td>
                          <td className="px-6 py-4 text-center font-bold text-slate-800">{scores.us || '-'}</td>
                          <td className="px-6 py-4 text-center">
                            <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-xl font-black text-sm">{final}</span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button onClick={() => openScoreModal(student)} className="bg-slate-100 hover:bg-blue-600 hover:text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all">Edit Nilai</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
            </div>
          </div>
        )}

        {activeTab === 'rekap' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Rekap Nilai Akhir</h2>
              <button onClick={exportToPDF} className="bg-blue-600 text-white px-8 py-3.5 rounded-2xl flex items-center gap-2 text-sm font-black shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all">
                <FileDown size={20} /> EKSPOR PDF
              </button>
            </div>
            <div className="bg-white rounded-3xl border overflow-x-auto shadow-sm">
                <table className="w-full text-[10px] min-w-[1000px]">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="p-4 border-r text-xs font-black text-slate-400 uppercase">No</th>
                      <th className="p-4 border-r text-left text-xs font-black text-slate-400 uppercase">Nama Siswa</th>
                      {SUBJECTS.map(sub => <th key={sub} className="p-2 border-r text-[9px] font-black text-slate-500 uppercase">{sub}</th>)}
                      <th className="p-2 border-r bg-blue-50 text-blue-600 text-[10px] font-black uppercase">Rata-rata</th>
                      <th className="p-2 bg-orange-50 text-orange-600 text-[10px] font-black uppercase">Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {getProcessedRecapData().map((s, i) => (
                      <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="p-4 border-r text-center font-bold text-slate-400">{i+1}</td>
                        <td className="p-4 border-r font-black text-slate-700">{s.name}</td>
                        {s.subjectNAs.map((na, idx) => <td key={idx} className="p-2 border-r text-center font-medium text-slate-600">{na.toFixed(2)}</td>)}
                        <td className="p-2 border-r text-center font-black text-blue-600 bg-blue-50/40">{s.average.toFixed(2)}</td>
                        <td className="p-2 text-center font-black text-orange-600 bg-orange-50/50">{s.rank}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
            </div>
          </div>
        )}

        {activeTab === 'legger' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Legger Rincian Nilai</h2>
              <button onClick={exportLeggerPDF} className="bg-white border-2 border-slate-100 px-6 py-3 rounded-xl flex items-center gap-2 text-xs font-bold hover:border-blue-200 transition-all">
                <FileDown size={16} /> DOWNLOAD LEGGER PDF
              </button>
            </div>
            <div className="bg-white rounded-3xl border overflow-x-auto shadow-sm">
              <table className="w-full text-[10px] border-collapse min-w-[1000px]">
                <thead className="bg-slate-50 sticky top-0">
                  <tr className="border-b">
                    <th className="p-4 border-r text-xs font-black text-slate-400 uppercase">No</th>
                    <th className="p-4 border-r text-left text-xs font-black text-slate-400 uppercase">Nama Siswa</th>
                    <th className="p-4 border-r text-left text-xs font-black text-slate-400 uppercase">Mata Pelajaran</th>
                    <th className="p-2 border-r text-center text-xs font-black text-slate-400 uppercase">S1-S5</th>
                    <th className="p-2 border-r text-center bg-slate-100 text-xs font-black text-slate-500">R-Smt</th>
                    <th className="p-2 border-r text-center bg-blue-50 text-blue-600 text-xs font-black uppercase">US</th>
                    <th className="p-2 text-center bg-indigo-600 text-white text-xs font-black uppercase">NA</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {students.map((s, i) => (
                    <React.Fragment key={s.id}>
                      {SUBJECTS.map((sub, subIdx) => {
                        const sc = s.subjectScores?.[sub] || { smt1: 0, smt2: 0, smt3: 0, smt4: 0, smt5: 0, us: 0 };
                        return (
                          <tr key={`${s.id}-${sub}`} className={`hover:bg-slate-50/50 transition-colors ${subIdx === 0 ? "border-t-2 border-slate-200" : ""}`}>
                            <td className="p-3 border-r text-center font-bold text-slate-400">{subIdx === 0 ? i + 1 : ''}</td>
                            <td className="p-3 border-r font-black text-slate-700">{subIdx === 0 ? s.name : ''}</td>
                            <td className="p-3 border-r bg-slate-50 font-bold text-slate-600">{sub}</td>
                            <td className="p-2 border-r text-center text-slate-500">{sc.smt1}, {sc.smt2}, {sc.smt3}, {sc.smt4}, {sc.smt5}</td>
                            <td className="p-2 border-r text-center font-bold bg-slate-50">{calculateAverageSmt(sc).toFixed(2)}</td>
                            <td className="p-2 border-r text-center font-black text-blue-600 bg-blue-50/30">{sc.us}</td>
                            <td className="p-2 text-center font-black text-indigo-700 bg-indigo-50/50">{calculateFinal(sc).toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-4xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-3xl font-black text-slate-800">Pengaturan & Manajemen</h2>
            
            <div className="bg-white p-8 rounded-[2.5rem] border shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b pb-6">
                <div className="flex items-center gap-4">
                  <div className="bg-emerald-100 p-4 rounded-3xl text-emerald-600">
                    <UserPlus size={32} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800">Manajemen Pengguna</h3>
                    <p className="text-sm text-slate-500">Tambah akses untuk guru atau admin lain</p>
                  </div>
                </div>
                <button onClick={() => setShowAddUser(!showAddUser)} className={`px-6 py-3 rounded-2xl font-black text-sm flex items-center gap-2 transition-all ${showAddUser ? 'bg-slate-100 text-slate-600' : 'bg-blue-600 text-white shadow-lg shadow-blue-100'}`}>
                  {showAddUser ? <X size={18} /> : <Plus size={18} />} {showAddUser ? 'Batal' : 'Tambah User'}
                </button>
              </div>

              {showAddUser && (
                <form onSubmit={handleAddUser} className="bg-slate-50 p-6 rounded-3xl border border-blue-100 grid grid-cols-1 md:grid-cols-4 gap-4 items-end animate-in slide-in-from-top-4 duration-300">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Username</label>
                    <div className="relative">
                      <UserIcon size={16} className="absolute left-4 top-4 text-slate-400" />
                      <input type="text" placeholder="Username" className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-blue-500" value={newUser.username} onChange={(e) => setNewUser({...newUser, username: e.target.value})} required />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Password</label>
                    <div className="relative">
                      <Key size={16} className="absolute left-4 top-4 text-slate-400" />
                      <input type="password" placeholder="Password" className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-blue-500" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} required />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Role</label>
                    <div className="relative">
                      <ShieldCheck size={16} className="absolute left-4 top-4 text-slate-400" />
                      <select className="w-full pl-11 pr-4 py-3.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-blue-500 appearance-none" value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})}>
                        <option value="Guru">Guru</option>
                        <option value="Admin">Admin</option>
                      </select>
                    </div>
                  </div>
                  <button type="submit" className="w-full py-3.5 rounded-xl bg-emerald-600 text-white font-black hover:bg-emerald-700 shadow-lg shadow-emerald-100">Simpan User</button>
                </form>
              )}

              <div className="bg-slate-50/50 rounded-2xl border overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-100/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <tr>
                      <th className="px-6 py-4">Username</th>
                      <th className="px-6 py-4">Role</th>
                      <th className="px-6 py-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {appUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-white transition-colors">
                        <td className="px-6 py-4 font-bold text-slate-700">{u.username}</td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${u.role === 'Admin' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-600'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => deleteUser(u.id)} className="text-slate-300 hover:text-red-500 transition-colors p-2"><Trash2 size={16} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div className="bg-white p-8 rounded-[2.5rem] border shadow-sm space-y-6">
                  <div className="flex items-center gap-4 border-b pb-6">
                    <div className="bg-blue-100 p-4 rounded-3xl text-blue-600"><UserIcon size={32} /></div>
                    <h3 className="text-xl font-black text-slate-800">Profil Saya</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">User ID</span>
                      <p className="font-mono text-xs bg-slate-50 p-3 rounded-xl border truncate">{user?.uid}</p>
                    </div>
                  </div>
               </div>

               <div className="bg-white p-8 rounded-[2.5rem] border-2 border-red-50 shadow-sm space-y-6">
                  <div className="flex items-center gap-4 border-b pb-6">
                    <div className="bg-red-100 p-4 rounded-3xl text-red-600"><ShieldAlert size={32} /></div>
                    <h3 className="text-xl font-black text-slate-800">Area Berbahaya</h3>
                  </div>
                  <button onClick={() => setShowResetModal(true)} className="w-full flex items-center justify-center gap-2 bg-red-600 text-white px-6 py-4 rounded-2xl font-black text-sm shadow-xl shadow-red-100 hover:bg-red-700 transition-all">
                    <Lock size={16} /> RESET SEMUA DATA
                  </button>
               </div>
            </div>

            <div className="bg-slate-100/50 p-8 rounded-[2.5rem] flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="bg-white p-3 rounded-2xl shadow-sm"><Info size={24} className="text-slate-400" /></div>
                <div>
                  <h4 className="font-black text-slate-800">E-Nilai</h4>
                  <p className="text-xs text-slate-500">Build: {APP_VERSION}</p>
                </div>
              </div>
              <button onClick={handleLogout} className="bg-white text-red-600 px-6 py-2.5 rounded-xl font-black text-xs border border-red-100 hover:bg-red-50">LOGOUT</button>
            </div>
          </div>
        )}

        {isModalOpen && editingStudent && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="bg-blue-600 p-8 text-white flex justify-between items-center">
                <div>
                  <h3 className="font-black text-xl">{editingStudent.name}</h3>
                  <p className="text-xs opacity-70 font-bold uppercase tracking-widest mt-1">{selectedSubject}</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition-colors"><X size={20} /></button>
              </div>
              <div className="p-8 space-y-4 max-h-[70vh] overflow-y-auto">
                {[1,2,3,4,5].map(n => (
                  <div key={n} className="flex justify-between items-center bg-slate-50 p-3 rounded-2xl border">
                    <span className="text-xs font-black text-slate-500 uppercase">Smt {n}</span>
                    <input type="number" className="w-20 p-2 border-2 border-transparent bg-white rounded-xl text-center font-black focus:border-blue-500 outline-none" value={tempScores[`smt${n}`]} onChange={e => setTempScores({...tempScores, [`smt${n}`]: e.target.value})} />
                  </div>
                ))}
                <div className="pt-4 border-t">
                  <div className="bg-blue-50 p-5 rounded-3xl border-2 border-blue-100">
                    <label className="text-[10px] font-black text-blue-600 block mb-2 uppercase tracking-widest text-center">Nilai Ujian Sekolah (US)</label>
                    <input type="number" className="w-full p-3 border-none bg-white rounded-2xl text-4xl font-black text-blue-600 outline-none text-center" value={tempScores.us} onChange={e => setTempScores({...tempScores, us: e.target.value})} />
                  </div>
                </div>
                <button onClick={saveScore} className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black text-lg shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all">SIMPAN NILAI</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }) {
  return (
    <button onClick={onClick} className={`flex flex-col md:flex-row items-center gap-3 p-4 md:p-4 rounded-2xl transition-all duration-200 group ${active ? 'bg-blue-600 text-white shadow-xl shadow-blue-100' : 'text-slate-400 hover:bg-slate-50'}`}>
      <div className={`${active ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>{icon}</div>
      <span className={`text-[10px] md:text-sm font-black ${active ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'}`}>{label}</span>
    </button>
  );
}

function StatsCard({ title, value, icon }) {
  return (
    <div className="bg-white p-6 rounded-[2rem] border shadow-sm group">
      <div className="flex justify-between items-center mb-3">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest group-hover:text-blue-600 transition-colors">{title}</span>
        <div className="p-2 bg-slate-50 rounded-xl group-hover:bg-blue-50 transition-colors">{icon}</div>
      </div>
      <div className="text-3xl font-black text-slate-800">{value}</div>
    </div>
  );
}