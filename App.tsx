import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Bell, Menu, Shirt, Calendar, Compass, Settings, Sun, Moon, Sparkles, ChevronRight, Plus, ShoppingBag, Crown, Store, User, LogOut, FileText, Shield, Share2, Mail, Lock, LogIn, UserPlus, Package, Truck, CheckCircle2, Camera, ScanText, Layers, MonitorPlay, MousePointer2, Cloud, CloudRain, CloudSnow, CloudLightning, MapPin, Upload } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db, handleFirestoreError, OperationType } from './src/lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User as FirebaseUser } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, doc, deleteDoc } from 'firebase/firestore';

const App: React.FC = () => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showGoogleConfirm, setShowGoogleConfirm] = useState(false);
  const [activeTab, setActiveTab] = useState('accueil');
  const [priceFilter, setPriceFilter] = useState<'all' | 'under20' | '20to50' | 'over50'>('all');
  const [profileType, setProfileType] = useState<'none' | 'standard' | 'pro'>('none');
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDocument, setShowDocument] = useState<'none' | 'privacy' | 'terms'>('none');
  const [isScanning, setIsScanning] = useState(false);
  const [scanState, setScanState] = useState<'idle' | 'scanning' | 'searching' | 'done'>('idle');
  const [dressingCategory, setDressingCategory] = useState('tous');
  const [dressingColor, setDressingColor] = useState('tous');
  const [scanName, setScanName] = useState('');
  const [scanMarque, setScanMarque] = useState('');
  const [scanMaterial, setScanMaterial] = useState('');
  const [scanColor, setScanColor] = useState('');
  const [scanOriginalImage, setScanOriginalImage] = useState<string | null>(null);
  const [scanEnhancedImage, setScanEnhancedImage] = useState<string | null>(null);
  const [dressingItems, setDressingItems] = useState<any[]>([]);
  const [mannequinRotation, setMannequinRotation] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [weatherData, setWeatherData] = useState<{temp: number, desc: string, icon: any, location: string} | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const fetchWeather = async (lat: number, lon: number) => {
    setWeatherLoading(true);
    try {
      // Reverse geocoding for location name
      const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
      const geoData = await geoRes.json();
      const locationName = geoData.address.city || geoData.address.town || geoData.address.village || 'Votre position';

      // Weather data
      const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
      const weatherDataStr = await weatherRes.json();
      
      const temp = Math.round(weatherDataStr.current.temperature_2m);
      const code = weatherDataStr.current.weather_code;
      
      let desc = 'Ensoleillé';
      let icon = <Sun className="w-8 h-8 text-amber-400" />;
      
      if (code === 0) { desc = 'Ciel clair'; icon = <Sun className="w-8 h-8 text-amber-400" />; }
      else if (code >= 1 && code <= 3) { desc = 'Nuageux'; icon = <Cloud className="w-8 h-8 text-gray-400" />; }
      else if (code === 45 || code === 48) { desc = 'Brouillard'; icon = <Cloud className="w-8 h-8 text-gray-300" />; }
      else if (code >= 51 && code <= 67) { desc = 'Pluie'; icon = <CloudRain className="w-8 h-8 text-blue-400" />; }
      else if (code >= 71 && code <= 77) { desc = 'Neige'; icon = <CloudSnow className="w-8 h-8 text-blue-200" />; }
      else if (code >= 80 && code <= 82) { desc = 'Averses'; icon = <CloudRain className="w-8 h-8 text-blue-500" />; }
      else if (code >= 95 && code <= 99) { desc = 'Orage'; icon = <CloudLightning className="w-8 h-8 text-yellow-500" />; }

      setWeatherData({ temp, desc, icon, location: locationName });
    } catch (err) {
      setWeatherError('Erreur météo');
    } finally {
      setWeatherLoading(false);
    }
  };

  const requestLocation = () => {
    if ("geolocation" in navigator) {
      setWeatherLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fetchWeather(position.coords.latitude, position.coords.longitude);
        },
        (error) => {
          setWeatherError('Position non autorisée');
          setWeatherLoading(false);
        }
      );
    } else {
      setWeatherError('Géolocalisation non supportée');
    }
  };

  useEffect(() => {
    let isMounted = true;
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (!isMounted) return;
      setUser(currentUser);
      setIsAuthenticated(!!currentUser);
      setAuthLoading(false);
    });

    const timeout = setTimeout(() => {
      if (isMounted) {
        setAuthLoading(false);
      }
    }, 5000);

    return () => {
      isMounted = false;
      clearTimeout(timeout);
      unsubscribeAuth();
    };
  }, []);

  useEffect(() => {
    if (user?.uid) {
      const q = query(collection(db, 'dressingItems'), where('userId', '==', user.uid));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
        items.sort((a, b) => {
          const tA = a.createdAt?.seconds || 0;
          const tB = b.createdAt?.seconds || 0;
          return tB - tA;
        });
        setDressingItems(items);
      }, (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, 'dressingItems');
        } catch (e) {
          // Error already logged by handleFirestoreError
        }
      });
      return () => unsubscribe();
    } else {
      setDressingItems([]);
    }
  }, [user]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const handleSignInWithGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      if (
        error.code === 'auth/popup-closed-by-user' ||
        error.code === 'auth/cancelled-popup-request' || 
        error.message.includes('Pending promise was never set')
      ) {
        // user closed popup or firebase internal assertion error on popup close
        console.log('Login cancelled by user');
        return;
      }
      console.error('Login error:', error);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setShowLogoutConfirm(false);
    } catch (error) {
      console.error(error);
    }
  };

  const startScan = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 1000;
        let width = img.width;
        let height = img.height;
        
        if (width > height) {
          if (width > MAX_DIM) {
            height *= MAX_DIM / width;
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width *= MAX_DIM / height;
            height = MAX_DIM;
          }
        }
        
        // Force a 4:5 aspect ratio with padding for perfect gallery display
        const targetRatio = 4 / 5;
        const currentRatio = width / height;
        
        let canvasWidth = width;
        let canvasHeight = height;
        
        if (currentRatio > targetRatio) {
           canvasHeight = width / targetRatio;
        } else {
           canvasWidth = height * targetRatio;
        }

        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff'; // Off-white/gray background for uniform item shots
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          // Draw image centered
          const x = (canvasWidth - width) / 2;
          const y = (canvasHeight - height) / 2;
          ctx.drawImage(img, x, y, width, height);
          
          const processedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

          setScanOriginalImage(processedDataUrl);
          setIsScanning(true);
          setScanState('scanning');
          
          try {
            const response = await fetch('/api/scan', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ imageBase64: processedDataUrl })
            });
            
            setScanState('searching');
            const data = await response.json();
            
            if (data.enhancedImage) {
              setScanEnhancedImage(data.enhancedImage);
            } else {
              setScanEnhancedImage(processedDataUrl);
            }
            
            if (data.category && data.category !== "tous") setDressingCategory(data.category);
            if (data.description) setScanName(data.description);
            if (data.brand) setScanMarque(data.brand);
            if (data.color) setScanColor(data.color.charAt(0).toUpperCase() + data.color.slice(1).toLowerCase());
            if (data.material) setScanMaterial(data.material.charAt(0).toUpperCase() + data.material.slice(1).toLowerCase());
            
            setScanState('done');
          } catch (error) {
            console.error('Scan Error:', error);
            setScanEnhancedImage(processedDataUrl);
            setScanState('done');
          }
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };
  
  const [isFinishingScan, setIsFinishingScan] = useState(false);

  const finishScan = async () => {
    setIsFinishingScan(true);
    try {
      const imageUrl = scanEnhancedImage || scanOriginalImage || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=300&q=80';
      const payload: any = {
        name: scanName || 'Nouvel Habit',
        category: dressingCategory === 'tous' ? 'hauts' : dressingCategory,
        image: imageUrl,
        color: scanColor || 'tous', // Add default color if needed
        createdAt: new Date()
      };
      
      if (scanMarque) payload.brand = scanMarque;
      if (scanMaterial) payload.material = scanMaterial;
      if (scanColor) payload.color = scanColor;

      if (user) {
        payload.userId = user.uid;
        payload.createdAt = serverTimestamp();
        payload.updatedAt = serverTimestamp();
        await addDoc(collection(db, 'dressingItems'), payload);
      } else {
        // Fallback for unauthenticated users
        payload.id = Date.now().toString();
        setDressingItems(prev => [payload, ...prev]);
      }

      setTimeout(() => {
        setIsScanning(false);
        setScanState('idle');
        // Reset scan fields
        setScanName('');
        setScanMarque('');
        setScanMaterial('');
        setScanColor('');
        setScanOriginalImage(null);
        setScanEnhancedImage(null);
        setIsFinishingScan(false);
      }, 800); // Give a little visual feedback time
    } catch (error) {
      setIsFinishingScan(false);
      if (user) {
        handleFirestoreError(error, OperationType.CREATE, 'dressingItems');
      } else {
        console.error(error);
      }
    }
  };

  const dailySuggestedItems = useMemo(() => {
    if (!dressingItems || dressingItems.length === 0) return [];
    const todayStr = new Date().toDateString();
    let seed = 0;
    for (let i = 0; i < todayStr.length; i++) {
       seed += todayStr.charCodeAt(i);
    }
    const shuffled = [...dressingItems];
    for (let i = shuffled.length - 1; i > 0; i--) {
       seed = (seed * 9301 + 49297) % 233280;
       const rand = seed / 233280;
       const j = Math.floor(rand * (i + 1));
       [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, 9);
  }, [dressingItems]);

  if (authLoading) {
    return <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#0f1115] flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
    </div>;
  }

  if (profileType === 'none') {
    return (
      <div className="min-h-screen w-full bg-[#FAFAFA] dark:bg-[#0f1115] flex flex-col relative overflow-hidden transition-colors duration-300 font-sans">
        {/* Subtle radial gradient background effect */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-tr from-amber-100/20 via-purple-100/20 to-transparent dark:from-amber-900/20 dark:via-purple-900/20 rounded-full blur-[100px] -z-10 transition-colors duration-300 pointer-events-none"></div>

        {/* Header - Fixed at Top */}
        <header className="w-full flex items-center justify-between p-6 md:p-8 relative z-20">
          <div className="w-10"></div> {/* Spacer for balance */}
          <div className="text-[10px] md:text-xs font-semibold tracking-widest text-gray-400 uppercase text-center absolute left-1/2 -translate-x-1/2">
            VALA FASHION NEXT
          </div>
          <button 
             onClick={toggleTheme}
             className="w-10 h-10 flex items-center justify-center text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white rounded-full bg-white/50 dark:bg-gray-800/50 backdrop-blur-md transition-all shadow-sm"
             aria-label="Changer de thème"
          >
            {isDarkMode ? <Sun className="w-4 h-4 md:w-5 md:h-5" /> : <Moon className="w-4 h-4 md:w-5 md:h-5" />}
          </button>
        </header>

        {/* Main Content - Centered */}
        <main className="flex-1 flex flex-col items-center justify-center px-4 w-full max-w-3xl mx-auto pb-12">
          {/* Logo and Titles */}
          <div className="flex flex-col items-center text-center mb-10 md:mb-12 cursor-default">
            <div className="w-20 h-20 md:w-24 md:h-24 mb-6 relative flex items-center justify-center">
               <div className="text-4xl md:text-5xl font-serif text-[#4B3B4B] dark:text-[#E8DCC8] transition-colors">V</div>
               <div className="absolute bg-[#C8A47E] w-[2px] h-12 md:h-16 rotate-45 z-10"></div>
               <div className="absolute bg-[#C8A47E] w-10 md:w-12 h-[2px] -rotate-12 z-10 top-6 md:top-8"></div>
            </div>

            <h1 className="text-5xl md:text-6xl lg:text-7xl font-serif font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-pink-500 to-purple-600 mb-2 leading-tight tracking-tight">
              VALA
            </h1>
            <h2 className="text-xl md:text-2xl font-serif italic text-purple-900/80 dark:text-purple-300/80 mb-6 transition-colors">
              fashion
            </h2>
            
            <div className="w-10 md:w-12 h-[1px] bg-gray-300 dark:bg-gray-700 mx-auto mb-6 transition-colors"></div>

            <p className="text-gray-500 dark:text-gray-400 max-w-[280px] md:max-w-md mx-auto text-xs md:text-sm leading-relaxed transition-colors">
              Votre dressing intelligent. Photographiez vos habits, créez vos styles, commandez auprès de vendeurs.
            </p>
          </div>

          {/* Cards */}
          <div className="flex flex-row items-center justify-center gap-4 md:gap-6 mb-8 w-full max-w-2xl px-2">
            {/* Standard Card */}
            <button 
              onClick={() => setProfileType('standard')}
              className="group flex flex-col items-center justify-center bg-white dark:bg-[#1a1c23] border border-gray-200 dark:border-gray-800 rounded-3xl p-5 md:p-8 w-[150px] md:w-[280px] h-[200px] md:h-[240px] transition-all hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-xl hover:shadow-gray-200/50 dark:hover:shadow-black/50"
            >
              <div className="w-12 h-12 bg-gray-50 dark:bg-gray-800/80 rounded-full flex items-center justify-center mb-4 md:mb-6 group-hover:scale-110 transition-transform">
                <ShoppingBag className="w-5 h-5 text-gray-700 dark:text-gray-300" />
              </div>
              <h3 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-2 md:mb-3">Standard</h3>
              <p className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium px-1 text-center">
                Découvrez des styles et commandez
              </p>
            </button>

            {/* Pro Card */}
            <button 
              onClick={() => setShowPaymentModal(true)}
              className="group flex flex-col items-center justify-center bg-[#18191E] dark:bg-black border border-transparent dark:border-gray-800 rounded-3xl p-5 md:p-8 w-[150px] md:w-[280px] h-[200px] md:h-[240px] transition-all hover:bg-black dark:hover:bg-gray-900 hover:shadow-2xl hover:shadow-black/20 dark:hover:shadow-black/80"
            >
              <div className="w-12 h-12 bg-gray-800 dark:bg-gray-900 rounded-full flex items-center justify-center mb-4 md:mb-6 group-hover:scale-110 transition-transform border border-gray-700/50 dark:border-gray-800">
                <Crown className="w-5 h-5 text-amber-500 dark:text-amber-400" />
              </div>
              <h3 className="text-lg md:text-xl font-bold text-white mb-2 md:mb-3">Pro</h3>
              <p className="text-[10px] md:text-xs text-gray-400 dark:text-gray-500 font-medium px-1 text-center">
                Vendeur spécialisé : créez les commandes
              </p>
            </button>
          </div>

          <p className="text-[11px] md:text-xs text-gray-400 font-medium tracking-wide">
            Choisissez un profil pour continuer
          </p>
        </main>

        {/* Payment Modal for Pro */}
        {showPaymentModal && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#1a1c23] rounded-3xl p-6 md:p-8 w-full max-w-sm flex flex-col items-center text-center shadow-2xl border border-gray-100 dark:border-gray-800 relative">
              <button 
                onClick={() => setShowPaymentModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-900 dark:hover:text-white"
              >
                ✕
              </button>
              
              <div className="w-14 h-14 bg-amber-100 dark:bg-amber-900/40 rounded-full flex items-center justify-center mb-4">
                <Crown className="w-6 h-6 text-amber-500" />
              </div>
              
              <h3 className="text-xl font-bold font-serif text-gray-900 dark:text-white mb-2">
                Devenez Vendeur Pro
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Frais d'activation : <strong className="text-gray-900 dark:text-white">20$</strong> (environ 50 000 FC)
              </p>
              
              <div className="w-full bg-gray-50 dark:bg-black/50 rounded-xl p-4 mb-4 border border-gray-100 dark:border-gray-800 text-left">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Paiement Mobile Money au :</p>
                <p className="text-lg font-mono font-medium text-gray-900 dark:text-white tracking-wide">+243 81 000 00 00</p>
              </div>
              
              <div className="w-full mb-6">
                <label className="block text-left text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                  Référence de transaction
                </label>
                <input 
                  type="text" 
                  placeholder="Ex: PP7X9..." 
                  className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 dark:bg-transparent dark:text-white"
                />
              </div>
              
              <button 
                onClick={() => {
                  setShowPaymentModal(false);
                  setProfileType('pro');
                }}
                className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium py-3 rounded-xl hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors shadow-lg shadow-gray-900/20 dark:shadow-white/10"
              >
                Valider et Activer Pro
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-[#FAFAFA] dark:bg-[#0f1115] flex flex-col relative overflow-hidden transition-colors duration-300 font-sans">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-to-tr from-amber-100/20 via-purple-100/20 to-transparent dark:from-amber-900/20 dark:via-purple-900/20 rounded-full blur-[100px] -z-10 transition-colors duration-300 pointer-events-none"></div>

        <header className="w-full flex items-center justify-between p-6 md:p-8 relative z-20">
          <button 
             onClick={() => setProfileType('none')}
             className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
          >
            ← Retour
          </button>
          <div className="text-[10px] md:text-xs font-semibold tracking-widest text-gray-400 uppercase text-center absolute left-1/2 -translate-x-1/2">
            VALA FASHION NEXT
          </div>
          <button 
             onClick={toggleTheme}
             className="w-10 h-10 flex items-center justify-center text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white rounded-full bg-white/50 dark:bg-gray-800/50 backdrop-blur-md transition-all shadow-sm"
             aria-label="Changer de thème"
          >
            {isDarkMode ? <Sun className="w-4 h-4 md:w-5 md:h-5" /> : <Moon className="w-4 h-4 md:w-5 md:h-5" />}
          </button>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center px-4 w-full max-w-md mx-auto pb-12 z-10">
          <div className="flex flex-col items-center text-center mb-8 cursor-default">
            <div className="w-16 h-16 md:w-20 md:h-20 mb-4 relative flex items-center justify-center">
               <div className="text-3xl md:text-4xl font-serif text-[#4B3B4B] dark:text-[#E8DCC8] transition-colors">V</div>
               <div className="absolute bg-[#C8A47E] w-[2px] h-10 md:h-12 rotate-45 z-10"></div>
               <div className="absolute bg-[#C8A47E] w-8 md:w-10 h-[2px] -rotate-12 z-10 top-4 md:top-6"></div>
            </div>
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-gray-900 dark:text-white mb-2 leading-tight tracking-tight">
              {authMode === 'login' ? 'Bon retour' : 'Rejoindre Vala'}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              {authMode === 'login' ? 'Connectez-vous pour accéder à votre dressing.' : 'Créez votre compte pour commencer.'}
            </p>
          </div>

          <div className="w-full bg-white dark:bg-[#1a1c23] p-8 md:p-10 rounded-[2rem] shadow-xl shadow-gray-200/50 dark:shadow-black/50 border border-gray-100 dark:border-gray-800">
             <form onSubmit={(e) => { e.preventDefault(); setIsAuthenticated(true); }} className="space-y-5">
               {authMode === 'register' && (
                 <div className="flex gap-4">
                   <div className="space-y-1.5 flex-1">
                     <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest px-1">Prénom</label>
                     <div className="relative">
                       <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                       <input type="text" placeholder="Camille" required className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-3.5 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all dark:text-white" />
                     </div>
                   </div>
                   <div className="space-y-1.5 flex-1">
                     <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest px-1">Nom</label>
                     <div className="relative">
                       <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                       <input type="text" placeholder="Dupont" required className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-3.5 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all dark:text-white" />
                     </div>
                   </div>
                 </div>
               )}
               <div className="space-y-1.5">
                 <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest px-1">Email</label>
                 <div className="relative">
                   <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                   <input type="email" placeholder="camille@example.com" required={authMode === 'register'} className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-3.5 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all dark:text-white" />
                 </div>
               </div>
               <div className="space-y-1.5">
                 <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest px-1">Mot de passe</label>
                 <div className="relative">
                   <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                   <input type="password" placeholder="••••••••" required={authMode === 'register'} className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-xl pl-12 pr-4 py-3.5 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all dark:text-white" />
                 </div>
               </div>

               <button type="submit" className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium py-3.5 rounded-xl mt-6 hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors shadow-lg shadow-gray-900/20 dark:shadow-white/10 flex items-center justify-center gap-2">
                 {authMode === 'login' ? <><LogIn className="w-5 h-5" /> Se connecter</> : <><UserPlus className="w-5 h-5" /> S'inscrire</>}
               </button>
             </form>

             <div className="relative my-6 text-center">
               <div className="absolute inset-0 flex items-center">
                 <div className="w-full border-t border-gray-200 dark:border-gray-800"></div>
               </div>
               <span className="relative bg-white dark:bg-[#1a1c23] px-4 text-xs font-medium text-gray-400 uppercase tracking-widest">Ou continuer avec</span>
             </div>

             <div className="text-center">
               <button
                  type="button"
                  onClick={handleSignInWithGoogle}
                  className="w-full bg-white dark:bg-transparent border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 font-medium py-3.5 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors flex items-center justify-center gap-3 shadow-sm shadow-gray-200/20 dark:shadow-none"
               >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Google
               </button>
             </div>

             <div className="mt-8 text-center">
               <button 
                 onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
                 className="text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer"
               >
                 {authMode === 'login' ? 'Pas encore de compte ? S\'inscrire' : 'Déjà un compte ? Se connecter'}
               </button>
             </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF9] dark:bg-[#0f1115] text-gray-800 dark:text-gray-200 font-sans flex transition-colors duration-300">
      {/* Sidebar */}
      <aside className="w-64 border-r border-gray-200 dark:border-gray-800 hidden md:flex flex-col bg-white dark:bg-[#15171e] transition-colors duration-300">
        <div className="p-8">
          <h1 className="text-3xl font-serif tracking-widest font-bold text-gray-900 dark:text-white">VALA</h1>
          <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-widest mt-2 font-medium">Garde-robe intelligente</p>
        </div>
        <nav className="flex-1 px-4 space-y-2">
          <NavItem icon={<Compass className="w-5 h-5" />} label="Accueil" active={activeTab === 'accueil'} onClick={() => setActiveTab('accueil')} />
          <NavItem icon={<Shirt className="w-5 h-5" />} label="Mon Dressing" active={activeTab === 'dressing'} onClick={() => setActiveTab('dressing')} />
          <NavItem icon={<Sparkles className="w-5 h-5" />} label="Tenues IA" active={activeTab === 'tenues'} onClick={() => setActiveTab('tenues')} />
          <NavItem icon={<ShoppingBag className="w-5 h-5" />} label="Marché Vala" active={activeTab === 'marche'} onClick={() => setActiveTab('marche')} />
          {profileType === 'pro' && (
            <NavItem icon={<Store className="w-5 h-5" />} label="Ma Boutique (Pro)" active={activeTab === 'boutique'} onClick={() => setActiveTab('boutique')} />
          )}
          <NavItem icon={<Package className="w-5 h-5" />} label={profileType === 'pro' ? "Commandes Clients" : "Mes Commandes"} active={activeTab === 'commandes'} onClick={() => setActiveTab('commandes')} />
          <NavItem icon={<Calendar className="w-5 h-5" />} label="Calendrier" active={activeTab === 'calendrier'} onClick={() => setActiveTab('calendrier')} />
        </nav>
        <div className="p-6 border-t border-gray-100 dark:border-gray-800">
          <NavItem icon={<Settings className="w-5 h-5" />} label="Mon Profil" active={activeTab === 'profil'} onClick={() => setActiveTab('profil')} />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="h-20 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between px-8 bg-white/50 dark:bg-[#15171e]/50 backdrop-blur-md sticky top-0 z-10 w-full transition-colors duration-300">
          <div className="md:hidden">
            <Menu className="w-6 h-6 text-gray-600 dark:text-gray-400 cursor-pointer hover:text-gray-900 dark:hover:text-white" />
          </div>
          <div className="flex-1 max-w-md hidden md:flex items-center bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700/50 rounded-full px-4 py-2 hover:bg-white dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600 transition-colors">
            <Search className="w-4 h-4 text-gray-400 mr-3" />
            <input 
              type="text" 
              placeholder="Rechercher un vêtement, une couleur, un style..." 
              className="bg-transparent border-none focus:outline-none text-sm w-full text-gray-700 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>
          <div className="flex items-center gap-5 ml-auto">
            <button 
              onClick={toggleTheme}
              className="relative p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
            >
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button className="relative p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
              <Bell className="w-5 h-5" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full border border-white"></span>
            </button>
            <button 
              onClick={() => setActiveTab('profil')}
              className="w-10 h-10 rounded-full bg-gray-200 border border-gray-200 overflow-hidden cursor-pointer shadow-sm hover:ring-2 hover:ring-offset-2 focus:ring-2 focus:ring-offset-2 hover:ring-gray-900 focus:ring-gray-900 dark:hover:ring-white dark:focus:ring-white transition-all outline-none"
            >
              <img src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&q=80" alt="User Avatar" className="w-full h-full object-cover" />
            </button>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          {activeTab === 'accueil' && (
            <div className="max-w-5xl mx-auto space-y-10 pb-12">
              
              {/* Greeting & Weather Context */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h2 className="text-3xl font-serif text-gray-900 dark:text-white">Bonjour, Camille !</h2>
                <p className="text-gray-500 dark:text-gray-400 mt-2 font-medium">Prête à composer la tenue parfaite aujourd'hui ?</p>
              </div>
              {weatherData ? (
                <div className="flex items-center gap-4 bg-white dark:bg-[#1a1c23] px-6 py-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 transition-colors">
                  {weatherData.icon}
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-1">
                      {weatherData.temp}°C, {weatherData.desc}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {weatherData.location}
                    </span>
                  </div>
                </div>
              ) : (
                <button
                  onClick={requestLocation}
                  disabled={weatherLoading}
                  className="flex items-center gap-3 bg-white dark:bg-[#1a1c23] px-5 py-3.5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800 text-left"
                >
                  <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                    {weatherLoading ? (
                       <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                       <MapPin className="w-5 h-5 text-amber-600 dark:text-amber-500" />
                    )}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">
                      {weatherError || 'Activer la météo locale'}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Où êtes-vous ?
                    </span>
                  </div>
                </button>
              )}
            </div>

            {/* AI Suggestion Hero */}
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#F5EEE6] to-[#E9F0ED] dark:from-[#2a2c36] dark:to-[#1f2128] border border-gray-200 dark:border-gray-800 shadow-sm transition-colors">
              <div className="absolute inset-0 bg-white/20 dark:bg-black/20"></div>
              <div className="relative p-8 md:p-12 flex flex-col md:flex-row items-center gap-10">
                <div className="flex-1 space-y-6 z-10">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-white/80 dark:bg-black/40 backdrop-blur-md rounded-full text-xs font-semibold text-indigo-700 dark:text-indigo-400 shadow-sm border border-white dark:border-gray-700">
                    <Sparkles className="w-3.5 h-3.5" /> Recommandation IA du jour
                  </div>
                  <h3 className="text-4xl lg:text-5xl font-serif text-gray-900 dark:text-white leading-tight">
                    Votre look <br /><span className="italic text-gray-600 dark:text-gray-400">sur mesure.</span>
                  </h3>
                  <p className="text-gray-600 dark:text-gray-300 max-w-md leading-relaxed text-sm">
                    {weatherData 
                      ? (weatherData.temp > 24 
                          ? `Notre IA a analysé votre dressing, la météo actuelle (${weatherData.temp}°C) et les tendances estivales pour vous proposer ce look léger et frais, idéal pour affronter la chaleur avec style.`
                          : weatherData.temp > 14 
                          ? `Notre IA a analysé votre dressing et notre base de styles pour vous proposer cette tenue polyvalente, parfaite pour cette journée douce (${weatherData.temp}°C).`
                          : weatherData.temp > 5 
                          ? `Face aux températures fraîches (${weatherData.temp}°C), notre IA a composé ce style élégant et superposé, inspiré des classiques intemporels.`
                          : `Affrontez le froid (${weatherData.temp}°C) avec grâce. Notre IA a sélectionné ces vêtements pour une isolation et un style optimaux.`
                        )
                      : "Notre IA a analysé votre dressing, la météo actuelle et les tendances d'internet pour vous proposer ce look sophistiqué."}
                  </p>
                  <button 
                    onClick={() => {
                       const btn = document.getElementById('essayer-btn');
                       if (btn) {
                         const oldText = btn.innerHTML;
                         btn.innerHTML = '<div class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> Génération...';
                         btn.classList.add('opacity-80', 'pointer-events-none');
                         setTimeout(() => {
                           // Set the generated outfit using the newest dressing item if available
                           if (dressingItems.length > 0) {
                             const latestItem = dressingItems[0];
                             // Change the main and secondary images randomly or using latest
                             const newMain = latestItem.image;
                             const newSecondary = dressingItems.length > 1 ? dressingItems[1].image : "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500&q=80";
                             const mainImg = document.getElementById('main-outfit-image') as HTMLImageElement;
                             const secImg = document.getElementById('secondary-outfit-image') as HTMLImageElement;
                             if (mainImg) mainImg.src = newMain;
                             if (secImg) secImg.src = newSecondary;
                           }
                           
                           btn.innerHTML = 'Tenue générée avec succès !';
                           btn.classList.replace('bg-gray-900', 'bg-green-600');
                           btn.classList.replace('dark:bg-white', 'dark:bg-green-500');
                           btn.classList.replace('text-white', 'text-white');
                           btn.classList.replace('dark:text-gray-900', 'dark:text-white');
                           setTimeout(() => {
                             btn.innerHTML = oldText;
                             btn.classList.replace('bg-green-600', 'bg-gray-900');
                             btn.classList.replace('dark:bg-green-500', 'dark:bg-white');
                             btn.classList.replace('dark:text-white', 'dark:text-gray-900');
                             btn.classList.remove('opacity-80', 'pointer-events-none');
                           }, 3000);
                         }, 2500);
                       }
                    }}
                    id="essayer-btn"
                    className="inline-flex items-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-7 py-3.5 rounded-full hover:bg-gray-800 dark:hover:bg-gray-100 transition-all shadow-xl shadow-gray-900/20 dark:shadow-white/10 font-medium text-sm hover:scale-105 active:scale-95"
                  >
                    Essayer cette tenue <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                
                {/* Image Composition */}
                <div className="w-full md:w-[45%] flex justify-center relative">
                  <div className="relative w-full max-w-[300px] aspect-[3/4]">
                    <div className="absolute inset-0 bg-[#E3DCD5] dark:bg-[#343642] blur-2xl opacity-60 rounded-full translate-x-4 translate-y-4 transition-colors"></div>
                    
                    {/* Main Outfit Image */}
                    <img 
                      id="main-outfit-image"
                      src={dressingItems.length > 0 
                        ? dressingItems[0].image 
                        : (weatherData 
                          ? (weatherData.temp > 24 
                              ? "https://images.unsplash.com/photo-1515347619362-75fe3a3dbd03?w=500&q=80" 
                              : weatherData.temp > 14 
                              ? "https://images.unsplash.com/photo-1434389678219-c60f2dbf8413?w=500&q=80"
                              : weatherData.temp > 5
                              ? "https://images.unsplash.com/photo-1539533113208-f6df8cc8b543?w=500&q=80"
                              : "https://images.unsplash.com/photo-1517429128955-67750af9e844?w=500&q=80"
                            )
                          : "https://images.unsplash.com/photo-1434389678219-c60f2dbf8413?w=500&q=80")}
                      alt="Tenue principale" 
                      className="absolute top-0 right-0 w-3/4 h-5/6 object-cover rounded-2xl shadow-xl rotate-3 border-4 border-white z-10 transition-all duration-700"
                    />
                    
                    {/* Accessory/Secondary Image */}
                    <img 
                      id="secondary-outfit-image"
                      src={dressingItems.length > 1
                        ? dressingItems[1].image
                        : (weatherData 
                          ? (weatherData.temp > 24 
                              ? "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=500&q=80" 
                              : weatherData.temp > 14 
                              ? "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500&q=80"
                              : weatherData.temp > 5
                              ? "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=500&q=80"
                              : "https://images.unsplash.com/photo-1520903073618-42292f3f9fde?w=500&q=80"
                            )
                          : "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500&q=80")}
                      alt="Accessoire" 
                      className="absolute bottom-4 left-0 w-[55%] h-1/2 object-cover rounded-2xl shadow-2xl -rotate-6 border-4 border-white z-20 transition-all duration-700"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Content Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              
              {/* Recent Items */}
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xl font-serif font-medium text-gray-900 dark:text-white">Suggestions du Jour</h4>
                  <button onClick={() => setActiveTab('dressing')} className="text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">Voir tout</button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {dailySuggestedItems.map(item => (
                    <ClothingCard 
                      key={item.id}
                      image={item.image} 
                      name={item.name} 
                      category={item.category}
                      brand={item.brand}
                    />
                  ))}
                  
                  {/* Add Button */}
                  <div onClick={startScan} className="group bg-white dark:bg-[#15171e] border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 hover:text-gray-900 dark:hover:text-white hover:border-gray-400 dark:hover:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-all cursor-pointer p-4 h-48 md:h-[220px]">
                    <div className="w-10 h-10 rounded-full bg-gray-50 dark:bg-gray-800 group-hover:bg-white dark:group-hover:bg-gray-700 flex items-center justify-center mb-3 transition-colors shadow-sm">
                      <Plus className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-medium">Nouveau</span>
                  </div>
                </div>
              </div>

              {/* Inspirations */}
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xl font-serif font-medium text-gray-900 dark:text-white">Inspirations du Ciel</h4>
                  <button className="text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">Explorer</button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="group relative rounded-2xl overflow-hidden aspect-[4/5] h-48 md:h-[220px] cursor-pointer">
                    <img src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="Style Urbain" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex flex-col justify-end p-5">
                      <span className="text-white font-medium text-sm mb-1 opacity-80">Collection</span>
                      <span className="text-white font-serif text-lg">Urban Chic</span>
                    </div>
                  </div>
                  <div className="group relative rounded-2xl overflow-hidden aspect-[4/5] h-48 md:h-[220px] cursor-pointer">
                    <img src="https://images.unsplash.com/photo-1495385794356-15371f348c31?w=600&q=80" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt="Style Minimaliste" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex flex-col justify-end p-5">
                      <span className="text-white font-medium text-sm mb-1 opacity-80">Édito</span>
                      <span className="text-white font-serif text-lg">Minimalisme</span>
                    </div>
                  </div>
                </div>
              </div>
              
            </div>
          </div>
          )}

          {activeTab === 'marche' && (
            <div className="max-w-5xl mx-auto pb-12">
               <div className="mb-8 border-b border-gray-100 dark:border-gray-800 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
                 <div>
                   <h2 className="text-3xl font-serif text-gray-900 dark:text-white mb-2">Marché Vala</h2>
                   <p className="text-gray-500 dark:text-gray-400 font-medium">Découvrez les créations de nos vendeurs Pro et commandez vos pièces préférées.</p>
                 </div>
                 
                 {/* Filters */}
                 <div className="flex bg-white dark:bg-[#1a1c23] p-1 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800">
                   <button 
                     onClick={() => setPriceFilter('all')} 
                     className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${priceFilter === 'all' ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                   >
                     Tous
                   </button>
                   <button 
                     onClick={() => setPriceFilter('under20')} 
                     className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${priceFilter === 'under20' ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                   >
                     -20$
                   </button>
                   <button 
                     onClick={() => setPriceFilter('20to50')} 
                     className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${priceFilter === '20to50' ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                   >
                     20$-50$
                   </button>
                   <button 
                     onClick={() => setPriceFilter('over50')} 
                     className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${priceFilter === 'over50' ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'}`}
                   >
                     50$+
                   </button>
                 </div>
               </div>
               
               <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
                 {/* Product 1 */}
                 {(priceFilter === 'all' || priceFilter === '20to50') && (
                   <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm flex flex-col group cursor-pointer hover:shadow-md transition-shadow">
                      <div className="relative">
                        <img src="https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=500&q=80" alt="Robe" className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500" />
                        <div className="absolute top-3 right-3 bg-white/90 dark:bg-black/90 backdrop-blur-md px-3 py-1 rounded-full text-sm font-bold text-gray-900 dark:text-white shadow-sm">
                          25$
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <h3 className="font-semibold text-gray-900 dark:text-white text-lg leading-tight mb-1">Robe d'Été Fleurie</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 flex items-center gap-1">
                          <Store className="w-3 h-3" /> Boutique Lydie
                        </p>
                        <button className="mt-auto w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-xl py-2.5 text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors">
                          Commander
                        </button>
                      </div>
                   </div>
                 )}
                 
                 {/* Product 2 */}
                 {(priceFilter === 'all' || priceFilter === '20to50') && (
                   <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm flex flex-col group cursor-pointer hover:shadow-md transition-shadow">
                      <div className="relative">
                        <img src="https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=500&q=80" alt="Veste" className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500" />
                        <div className="absolute top-3 right-3 bg-white/90 dark:bg-black/90 backdrop-blur-md px-3 py-1 rounded-full text-sm font-bold text-gray-900 dark:text-white shadow-sm">
                          45$
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <h3 className="font-semibold text-gray-900 dark:text-white text-lg leading-tight mb-1">Veste en Cuir Vintage</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 flex items-center gap-1">
                          <Store className="w-3 h-3" /> Urban Pro
                        </p>
                        <button className="mt-auto w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-xl py-2.5 text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors">
                          Commander
                        </button>
                      </div>
                   </div>
                 )}
                 
                 {/* Product 3 */}
                 {(priceFilter === 'all' || priceFilter === 'under20') && (
                   <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm flex flex-col group cursor-pointer hover:shadow-md transition-shadow">
                      <div className="relative">
                        <img src="https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=500&q=80" alt="Tshirt" className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500" />
                        <div className="absolute top-3 right-3 bg-white/90 dark:bg-black/90 backdrop-blur-md px-3 py-1 rounded-full text-sm font-bold text-gray-900 dark:text-white shadow-sm">
                          15$
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <h3 className="font-semibold text-gray-900 dark:text-white text-lg leading-tight mb-1">T-shirt Premium</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 flex items-center gap-1">
                          <Store className="w-3 h-3" /> Casual Wear
                        </p>
                        <button className="mt-auto w-full bg-border border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl py-2.5 text-sm font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                          Bientôt disponible
                        </button>
                      </div>
                   </div>
                 )}

                 {/* Product 4 (over 50 to test the filter) */}
                 {(priceFilter === 'all' || priceFilter === 'over50') && (
                   <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-2xl overflow-hidden shadow-sm flex flex-col group cursor-pointer hover:shadow-md transition-shadow">
                      <div className="relative">
                        <img src="https://images.unsplash.com/photo-1549298916-b41d501d3772?w=500&q=80" alt="Chaussures" className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500" />
                        <div className="absolute top-3 right-3 bg-white/90 dark:bg-black/90 backdrop-blur-md px-3 py-1 rounded-full text-sm font-bold text-gray-900 dark:text-white shadow-sm">
                          85$
                        </div>
                      </div>
                      <div className="p-5 flex flex-col flex-1">
                        <h3 className="font-semibold text-gray-900 dark:text-white text-lg leading-tight mb-1">Baskets Édition Limitée</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 flex items-center gap-1">
                          <Store className="w-3 h-3" /> Sneakers Hub
                        </p>
                        <button className="mt-auto w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-xl py-2.5 text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors">
                          Commander
                        </button>
                      </div>
                   </div>
                 )}
               </div>
               
               {priceFilter === 'over50' && (
                  <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6 italic">Affichage d'articles premium.</p>
               )}
            </div>
          )}

          {activeTab === 'boutique' && profileType === 'pro' && (
            <div className="max-w-5xl mx-auto pb-12">
               <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-gray-100 dark:border-gray-800 pb-6">
                 <div>
                   <h2 className="text-3xl font-serif text-gray-900 dark:text-white mb-2">Ma Boutique (Pro)</h2>
                   <p className="text-gray-500 dark:text-gray-400 font-medium">Publiez vos vêtements et gérez vos prix pour le marché Vala.</p>
                 </div>
                 <button className="flex items-center justify-center gap-2 bg-amber-500 text-white px-5 py-2.5 rounded-xl font-medium shadow-lg shadow-amber-500/20 hover:bg-amber-600 transition-colors shrink-0">
                   <Plus className="w-4 h-4" /> Publier un article
                 </button>
               </div>
               
               <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-3xl p-10 text-center flex flex-col items-center justify-center min-h-[300px]">
                 <div className="w-20 h-20 bg-amber-50 dark:bg-amber-500/10 rounded-full flex items-center justify-center mb-6">
                    <Store className="w-8 h-8 text-amber-500" />
                 </div>
                 <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Votre boutique est vide</h3>
                 <p className="text-gray-500 dark:text-gray-400 max-w-sm mb-8">
                   Commencez à générer des revenus en publiant votre premier article sur le marché Vala.
                 </p>
                 <button className="flex items-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-6 py-3.5 rounded-xl font-medium hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors hover:scale-105 active:scale-95 shadow-xl shadow-gray-900/20 dark:shadow-white/10">
                   <Plus className="w-4 h-4" /> Publier mon premier article
                 </button>
               </div>
            </div>
          )}

          {activeTab === 'commandes' && (
            <div className="max-w-4xl mx-auto pb-12">
               <div className="mb-8 border-b border-gray-100 dark:border-gray-800 pb-6">
                 <h2 className="text-3xl font-serif text-gray-900 dark:text-white mb-2">
                   {profileType === 'pro' ? 'Commandes Clients' : 'Mes Commandes'}
                 </h2>
                 <p className="text-gray-500 dark:text-gray-400 font-medium">
                   {profileType === 'pro' ? 'Suivez et gérez les commandes de votre boutique.' : 'Suivez l\'état de vos achats récents.'}
                 </p>
               </div>
               
               <div className="space-y-6">
                 {/* Order Item 1 - Terminated */}
                 <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row gap-6 items-center">
                    <img src="https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=300&q=80" alt="Veste" className="w-24 h-24 object-cover rounded-xl" />
                    <div className="flex-1 text-center md:text-left">
                      <div className="flex flex-col md:flex-row md:items-center justify-between mb-2">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Veste en Cuir Vintage</h3>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white mt-2 md:mt-0">45$</span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Commande #ORD-84920 • Le 12 Mai 2026</p>
                      
                      <div className="flex items-center justify-center md:justify-start gap-2">
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 dark:bg-green-500/10 text-green-600 dark:text-green-400 rounded-full text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4" /> Terminée
                        </div>
                      </div>
                    </div>
                 </div>

                 {/* Order Item 2 - In Progress */}
                 <div className="bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row gap-6 items-center">
                    <img src="https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=300&q=80" alt="Robe" className="w-24 h-24 object-cover rounded-xl" />
                    <div className="flex-1 text-center md:text-left">
                      <div className="flex flex-col md:flex-row md:items-center justify-between mb-2">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">Robe d'Été Fleurie</h3>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white mt-2 md:mt-0">25$</span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Commande #ORD-85011 • Le 18 Mai 2026</p>
                      
                      <div className="flex items-center justify-center md:justify-start gap-2">
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-full text-xs font-semibold">
                          <Truck className="w-4 h-4" /> En cours de livraison
                        </div>
                        {profileType === 'pro' && (
                          <button className="ml-2 text-xs font-medium text-amber-600 hover:text-amber-700 underline">Marquer comme livrée</button>
                        )}
                      </div>
                    </div>
                 </div>

                 {/* Order Item 3 - Received / New */}
                 <div className="bg-white dark:bg-[#1a1c23] border border-amber-200 dark:border-amber-800/50 rounded-3xl p-6 shadow-md flex flex-col md:flex-row gap-6 items-center relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-amber-400"></div>
                    <img src="https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=300&q=80" alt="T-Shirt" className="w-24 h-24 object-cover rounded-xl" />
                    <div className="flex-1 text-center md:text-left">
                      <div className="flex flex-col md:flex-row md:items-center justify-between mb-2">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">T-shirt Premium</h3>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white mt-2 md:mt-0">15$</span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">Commande #ORD-85099 • Il y a 2 heures</p>
                      
                      <div className="flex items-center justify-center md:justify-start gap-2">
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-full text-xs font-semibold">
                          <Package className="w-4 h-4" /> Reçue (En attente)
                        </div>
                        {profileType === 'pro' && (
                          <button className="ml-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-3 py-1.5 rounded-lg text-xs font-medium">Expédier</button>
                        )}
                      </div>
                    </div>
                 </div>
               </div>
            </div>
          )}

          {activeTab === 'profil' && (
            <div className="max-w-3xl mx-auto pb-12">
               <div className="mb-8 border-b border-gray-100 dark:border-gray-800 pb-6">
                 <h2 className="text-3xl font-serif text-gray-900 dark:text-white mb-2">Mon Profil</h2>
                 <p className="text-gray-500 dark:text-gray-400 font-medium">Gérez vos paramètres et préférences.</p>
               </div>
               
               <div className="space-y-6">
                 {/* Profil info */}
                 <div className="flex items-center gap-5 bg-white dark:bg-[#1a1c23] p-6 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm">
                   <img src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&q=80" className="w-20 h-20 rounded-full object-cover border border-gray-200 dark:border-gray-700" alt="User" />
                   <div>
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-1">Camille</h3>
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-widest flex items-center gap-1">
                        {profileType === 'pro' ? <><Crown className="w-3 h-3 text-amber-500"/> Vendeur Pro</> : 'Compte Standard'}
                      </p>
                   </div>
                 </div>
                 
                 {/* Actions list */}
                 <div className="bg-white dark:bg-[#1a1c23] rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
                    <button onClick={toggleTheme} className="flex items-center justify-between p-5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors w-full text-left">
                      <div className="flex items-center gap-4 text-gray-700 dark:text-gray-200 font-medium text-sm">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          {isDarkMode ? <Sun className="w-5 h-5 text-gray-500" /> : <Moon className="w-5 h-5 text-gray-500" />}
                        </div>
                        Changer de thème
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    
                    <button onClick={() => { if (profileType === 'standard') setShowPaymentModal(true); else setProfileType('standard'); }} className="flex items-center justify-between p-5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors w-full text-left">
                      <div className="flex items-center gap-4 text-gray-700 dark:text-gray-200 font-medium text-sm">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          {profileType === 'pro' ? <User className="w-5 h-5 text-gray-500" /> : <Crown className="w-5 h-5 text-amber-500" />}
                        </div>
                        {profileType === 'pro' ? 'Passer en compte Standard' : 'Devenir Vendeur Pro'}
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    
                    <button className="flex items-center justify-between p-5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors w-full text-left">
                      <div className="flex items-center gap-4 text-gray-700 dark:text-gray-200 font-medium text-sm">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          <Share2 className="w-5 h-5 text-gray-500" />
                        </div>
                        Recommander l'application
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    
                    <button onClick={() => setShowDocument('privacy')} className="flex items-center justify-between p-5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors w-full text-left">
                      <div className="flex items-center gap-4 text-gray-700 dark:text-gray-200 font-medium text-sm">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          <Shield className="w-5 h-5 text-gray-500" />
                        </div>
                        Politique de confidentialité
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    
                    <button onClick={() => setShowDocument('terms')} className="flex items-center justify-between p-5 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors w-full text-left">
                      <div className="flex items-center gap-4 text-gray-700 dark:text-gray-200 font-medium text-sm">
                        <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                          <FileText className="w-5 h-5 text-gray-500" />
                        </div>
                        Conditions d'utilisation
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>

                    <button onClick={() => setShowLogoutConfirm(true)} className="flex items-center justify-between p-5 hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors w-full text-left">
                      <div className="flex items-center gap-4 text-red-500 font-medium text-sm">
                        <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-500/10 flex items-center justify-center">
                          <LogOut className="w-5 h-5 text-red-500" />
                        </div>
                        Se déconnecter
                      </div>
                    </button>
                 </div>
               </div>
            </div>
          )}

          {activeTab === 'dressing' && (
            <div className="h-full flex gap-4 md:gap-6 pb-12 w-full">
              {/* Sidebar for Canva-like filters */}
              <div className="hidden md:flex flex-col w-64 bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-3xl p-4 shadow-sm h-[calc(100vh-160px)] sticky top-24 shrink-0 overflow-y-auto">
                 <button onClick={startScan} className="w-full bg-gradient-to-r from-purple-500 to-amber-500 text-white rounded-xl py-3 px-4 font-semibold shadow-lg shadow-purple-500/20 mb-6 flex justify-center items-center gap-2 hover:opacity-90 transition-opacity">
                   <Camera className="w-5 h-5" /> Scan Intelligent
                 </button>
                 <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest px-2 mb-4">Catégories</h3>
                 <div className="space-y-1 mb-6">
                   {['tous', 'hauts', 'bas', 'chaussures', 'accessoires'].map(cat => (
                     <button 
                       key={cat} onClick={() => setDressingCategory(cat)} 
                       className={`w-full text-left px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${dressingCategory === cat ? 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-white'}`}
                     >
                       {cat.charAt(0).toUpperCase() + cat.slice(1)}
                     </button>
                   ))}
                 </div>
                 <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest px-2 mb-4">Couleurs</h3>
                 <div className="flex flex-wrap gap-2 px-2">
                   {['tous', 'Noir', 'Blanc', 'Bleu', 'Rouge', 'Vert', 'Beige'].map(c => (
                     <button 
                       key={c} onClick={() => setDressingColor(c)} 
                       className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${dressingColor === c ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}
                     >
                       {c}
                     </button>
                   ))}
                 </div>
              </div>
              
              {/* Main Canvas Area */}
              <div className="flex-1 bg-gray-50/50 dark:bg-black/20 border border-gray-100/50 dark:border-gray-800/50 rounded-3xl p-6 min-h-[calc(100vh-160px)]">
                <div className="md:hidden mb-4 flex gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
                   <button onClick={startScan} className="bg-gradient-to-r from-purple-500 to-amber-500 text-white rounded-xl px-4 py-2 text-sm font-medium flex-shrink-0 flex items-center gap-2">
                     <Camera className="w-4 h-4" /> Scan
                   </button>
                   {['tous', 'hauts', 'bas', 'chaussures', 'accessoires'].map(cat => (
                     <button 
                       key={cat} onClick={() => setDressingCategory(cat)} 
                       className={`px-4 py-2 rounded-xl text-sm font-medium flex-shrink-0 transition-colors ${dressingCategory === cat ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900' : 'bg-white dark:bg-[#1a1c23] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-800'}`}
                     >
                       {cat.charAt(0).toUpperCase() + cat.slice(1)}
                     </button>
                   ))}
                </div>
                <div className="md:hidden mb-6 flex gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
                   {['tous', 'Noir', 'Blanc', 'Bleu', 'Rouge', 'Vert', 'Beige'].map(c => (
                     <button 
                       key={c} onClick={() => setDressingColor(c)} 
                       className={`px-3 py-1.5 rounded-lg text-xs font-medium flex-shrink-0 transition-colors ${dressingColor === c ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}`}
                     >
                       {c}
                     </button>
                   ))}
                </div>

                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl md:text-2xl font-serif font-medium text-gray-900 dark:text-white">Votre Galerie</h2>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {dressingItems.length} article{dressingItems.length > 1 ? 's' : ''}
                  </div>
                </div>

                <motion.div layout className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                  <AnimatePresence>
                    {dressingItems
                      .filter(item => dressingCategory === 'tous' || item.category === dressingCategory)
                      .filter(item => dressingColor === 'tous' || (item.color && item.color.toLowerCase() === dressingColor.toLowerCase()))
                      .map(item => (
                      <motion.div
                        layout
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        whileHover={{ y: -6, scale: 1.02 }}
                        transition={{ duration: 0.3, type: "spring", stiffness: 300, damping: 20 }}
                        key={item.id}
                        className="bg-white dark:bg-[#1a1c23] rounded-2xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-800 group hover:shadow-2xl hover:shadow-amber-500/10 transition-shadow cursor-pointer block z-10 hover:z-20 relative"
                      >
                        <div className="aspect-[4/5] relative bg-gray-50 dark:bg-gray-900/50 overflow-hidden flex items-center justify-center p-4">
                          <motion.img 
                            src={item.image} 
                            alt={item.name} 
                            className="w-full h-full object-contain filter drop-shadow-md" 
                            whileHover={{ scale: 1.08, rotate: -2 }}
                            transition={{ type: "spring", stiffness: 200, damping: 15 }}
                          />
                          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button className="w-8 h-8 rounded-full bg-white/90 dark:bg-black/90 backdrop-blur-md flex items-center justify-center shadow-sm hover:scale-110 transition-transform">
                               <Layers className="w-4 h-4 text-gray-700 dark:text-gray-200" />
                            </button>
                          </div>
                        </div>
                        <div className="p-3">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{item.name}</p>
                          <p className="text-xs text-gray-500 capitalize">{item.category}</p>
                          {(item.color || item.material) && (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1.5 capitalize font-medium flex gap-1">
                              {item.material && <span>{item.material}</span>}
                              {item.material && item.color && <span>•</span>}
                              {item.color && <span>{item.color}</span>}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </motion.div>
              </div>
            </div>
          )}

          {activeTab === 'tenues' && (
            <div className="h-full flex flex-col lg:flex-row gap-6 pb-12 w-full items-stretch">
              {/* Left Panel: AI controls */}
              <div className="w-full lg:w-80 bg-white dark:bg-[#1a1c23] border border-gray-100 dark:border-gray-800 rounded-3xl p-6 shadow-sm flex flex-col shrink-0 relative overflow-hidden h-fit lg:sticky lg:top-24">
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl pointer-events-none"></div>
                <h2 className="text-2xl font-serif text-gray-900 dark:text-white mb-2">Styliste IA</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">Laissez notre IA composer la tenue parfaite depuis votre dressing.</p>
                
                <div className="space-y-4 flex-1">
                  <div>
                    <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest pl-1 mb-2 block">Occasion</label>
                    <div className="relative">
                      <select className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-900 dark:text-white appearance-none">
                        <option>Décontracté</option>
                        <option>Soirée élégante</option>
                        <option>Travail / Bureau</option>
                        <option>Sport</option>
                      </select>
                      <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 rotate-90 pointer-events-none" />
                    </div>
                  </div>
                  <div>
                     <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest pl-1 mb-2 block">Météo</label>
                     <div className="relative">
                       <select className="w-full bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-900 dark:text-white appearance-none">
                         <option>Ensoleillé (25°C+)</option>
                         <option>Doux (15°C - 24°C)</option>
                         <option>Frais (5°C - 14°C)</option>
                         <option>Froid (Moins de 5°C)</option>
                       </select>
                       <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 rotate-90 pointer-events-none" />
                     </div>
                  </div>
                </div>
                
                <button className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium py-3.5 rounded-xl hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors shadow-lg shadow-gray-900/20 dark:shadow-white/10 flex items-center justify-center gap-2 mt-6">
                  <Sparkles className="w-5 h-5 text-purple-400" /> Générer une tenue
                </button>
              </div>
              
              {/* Right Panel: 3D Mannequin View (Simulated) */}
              <div className="flex-1 bg-gradient-to-tr from-gray-100 to-gray-50 dark:from-gray-900 dark:to-gray-800 rounded-3xl border border-gray-200/50 dark:border-gray-700/50 relative overflow-hidden flex flex-col cursor-move min-h-[500px]"
                   onMouseMove={(e) => {
                     // simple mouse parallax for rotation effect
                     const rect = e.currentTarget.getBoundingClientRect();
                     const x = e.clientX - rect.left - rect.width / 2;
                     setMannequinRotation(x / 4);
                   }}
                   onMouseLeave={() => setMannequinRotation(0)}
              >
                 <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
                 <div className="flex-1 flex items-center justify-center relative" style={{ perspective: '1000px' }}>
                    <motion.div 
                      animate={{ rotateY: mannequinRotation }}
                      transition={{ type: "spring", stiffness: 100, damping: 30 }}
                      className="relative w-72 h-[450px] flex items-center justify-center pointer-events-none"
                      style={{ transformStyle: 'preserve-3d' }}
                    >
                       {/* Simulated mannequin base floor */}
                       <div className="absolute top-[80%] left-1/2 -translate-x-1/2 w-48 h-48 bg-black/10 dark:bg-white/10 rounded-full blur-2xl block" style={{ transform: 'rotateX(75deg)' }}></div>
                       
                       {/* The outfits mapped onto the mannequin plane */}
                       <div className="relative w-full h-full flex flex-col items-center justify-center group drop-shadow-2xl">
                         {/* Head/Shoulders placeholder */}
                         <div className="w-20 h-28 bg-gradient-to-b from-gray-300 to-gray-200 dark:from-gray-700 dark:to-gray-800 rounded-t-[50px] rounded-b-2xl opacity-40 mb-2"></div>
                         
                         {/* Top */}
                         <img src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=300&q=80" className="w-64 h-auto object-contain z-20 drop-shadow-xl -mb-10" alt="Top" />
                         
                         {/* Bottom */}
                         <img src="https://images.unsplash.com/photo-1542272604-780c8d5225fb?w=300&q=80" className="w-56 h-auto object-contain z-10 drop-shadow-xl" alt="Bottom" />
                       </div>
                    </motion.div>
                 </div>
                 
                 {/* 360 Hint */}
                 <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white/80 dark:bg-black/80 backdrop-blur-md px-5 py-2.5 rounded-full text-xs font-semibold text-gray-600 dark:text-gray-300 flex items-center gap-2 shadow-sm border border-gray-200 dark:border-gray-800 pointer-events-none">
                   <MonitorPlay className="w-4 h-4" /> Glissez pour pivoter à 360°
                 </div>
              </div>
            </div>
          )}

          {activeTab !== 'accueil' && activeTab !== 'dressing' && activeTab !== 'tenues' && activeTab !== 'marche' && activeTab !== 'boutique' && activeTab !== 'profil' && activeTab !== 'commandes' && (
             <div className="max-w-5xl mx-auto flex flex-col items-center justify-center h-64 text-gray-400 dark:text-gray-500">
               <Compass className="w-10 h-10 mb-4 opacity-50" />
               <p>Contenu de la section à venir...</p>
             </div>
          )}
        </div>

        {/* Scanner Modal */}
        {isScanning && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-hidden">
            <div className="bg-white dark:bg-[#1a1c23] rounded-[2rem] w-full max-w-lg overflow-hidden flex flex-col shadow-2xl border border-gray-100 dark:border-gray-800 relative">
              {/* Scanner Header */}
              <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center bg-white dark:bg-[#1a1c23] relative z-30">
                <div>
                   <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2"><ScanText className="w-5 h-5 text-amber-500" /> Scanner un vêtement</h3>
                   <p className="text-sm text-gray-500 mt-1">L'IA identifiera la meilleure photo produit correspondante.</p>
                </div>
                {scanState === 'idle' || scanState === 'done' ? (
                  <button onClick={() => setIsScanning(false)} className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors">✕</button>
                ) : null}
              </div>
              
              {/* Viewfinder */}
              <div className="relative bg-gray-100 dark:bg-black/40 h-[450px] flex items-center justify-center overflow-hidden">
                 {scanState === 'scanning' && (
                     <div className="absolute inset-0 flex items-center justify-center">
                     {/* Mock raw photo */}
                     <img src={scanOriginalImage || "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=500&q=80"} className="w-full h-full object-cover opacity-60 blur-[2px] transition-all duration-1000" alt="Raw capture" />
                     
                     {/* Scanning laser effect */}
                     <motion.div 
                       animate={{ top: ['0%', '100%', '0%'] }}
                       transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}
                       className="absolute left-0 right-0 h-1 bg-amber-500 shadow-[0_0_20px_#f59e0b] z-20"
                     />
                     <div className="absolute inset-x-8 inset-y-12 border-4 border-dashed border-white/50 rounded-3xl z-10"></div>
                     <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-black/60 text-white backdrop-blur-md px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-2 z-20">
                       <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                       Analyse de l'habit en cours...
                     </div>
                   </div>
                 )}
                 
                 {scanState === 'searching' && (
                   <div className="flex flex-col items-center justify-center z-20 animate-in fade-in zoom-in duration-300">
                     <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                     <p className="text-gray-900 dark:text-white font-semibold text-lg text-center">Trouver la photo studio idéale...</p>
                     <p className="text-sm text-gray-500 mt-2 text-center max-w-[250px]">L'IA détoure et cherche une image nette et propre pour votre dressing.</p>
                   </div>
                 )}

                 {scanState === 'done' && (
                   <motion.div 
                      initial={{ scale: 0.8, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ type: "spring", bounce: 0.5 }}
                      className="flex flex-col items-center justify-center z-20 w-full h-full p-4 bg-white dark:bg-[#1a1c23] overflow-y-auto"
                   >
                     <p className="text-sm font-semibold text-green-500 mb-2 mt-4 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Correspondance parfaite trouvée</p>
                     
                     <div className="flex gap-4 w-full justify-center items-stretch my-2">
                       <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 w-1/3 aspect-[4/5] flex items-center justify-center relative">
                         <img src={scanEnhancedImage || scanOriginalImage || "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=400&q=80"} alt="Perfect shot" className="w-full h-full object-contain filter drop-shadow-lg" />
                       </div>
                       <div className="flex-1 flex flex-col gap-2">
                         <input 
                           type="text" 
                           placeholder="Nom de l'habit" 
                           value={scanName} 
                           onChange={(e) => setScanName(e.target.value)}
                           className="bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 dark:text-white" 
                         />
                         <input 
                           type="text" 
                           placeholder="Marque" 
                           value={scanMarque} 
                           onChange={(e) => setScanMarque(e.target.value)}
                           className="bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 dark:text-white" 
                         />
                         <input 
                           type="text" 
                           placeholder="Matière (Ex: Coton)" 
                           value={scanMaterial} 
                           onChange={(e) => setScanMaterial(e.target.value)}
                           className="bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 dark:text-white" 
                         />
                         <input 
                           type="text" 
                           placeholder="Couleur (Ex: Noir)" 
                           value={scanColor} 
                           onChange={(e) => setScanColor(e.target.value)}
                           className="bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-gray-800 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 dark:text-white" 
                         />
                       </div>
                     </div>
                     <button disabled={isFinishingScan} onClick={finishScan} className={`w-full font-medium py-3 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 mt-4 ${isFinishingScan ? 'bg-green-600 dark:bg-green-500 text-white shadow-green-500/20 pointer-events-none' : 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 shadow-gray-900/20 dark:shadow-white/10'}`}>
                       {isFinishingScan ? (
                         <>
                           <CheckCircle2 className="w-5 h-5 animate-pulse" /> Validé avec succès!
                         </>
                       ) : (
                         <>
                           <Plus className="w-5 h-5" /> Ajouter à Mon Dressing
                         </>
                       )}
                     </button>
                   </motion.div>
                 )}
              </div>
            </div>
          </div>
        )}

        {/* Hidden File Input for Camera/Gallery */}
        <input 
          type="file" 
          accept="image/*" 
          ref={fileInputRef} 
          className="hidden" 
          onChange={handleFileUpload} 
        />

        {/* Modals for Profil Tab */}
        {showLogoutConfirm && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#1a1c23] rounded-3xl p-8 w-full max-w-sm flex flex-col items-center text-center shadow-2xl border border-gray-100 dark:border-gray-800">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/40 rounded-full flex items-center justify-center mb-6">
                <LogOut className="w-7 h-7 text-red-500" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Déconnexion</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">
                Êtes-vous sûr de vouloir vous déconnecter de votre compte Vala ?
              </p>
              <div className="flex w-full gap-4">
                <button 
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white font-medium py-3 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                >
                  Annuler
                </button>
                <button 
                  onClick={() => {
                    handleSignOut();
                  }}
                  className="flex-1 bg-red-500 text-white font-medium py-3 rounded-xl hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                  Déconnexion
                </button>
              </div>
            </div>
          </div>
        )}

        {showDocument !== 'none' && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-[#1a1c23] rounded-3xl p-8 w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl border border-gray-100 dark:border-gray-800 relative">
              <button 
                onClick={() => setShowDocument('none')}
                className="absolute top-6 right-6 p-2 bg-gray-100 dark:bg-gray-800 rounded-full text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors focus:outline-none"
              >
                ✕
              </button>
              <h3 className="text-2xl font-bold font-serif text-gray-900 dark:text-white mb-6">
                {showDocument === 'privacy' ? 'Politique de confidentialité' : 'Conditions d\'utilisation'}
              </h3>
              <div className="flex-1 overflow-y-auto pr-4 text-sm text-gray-600 dark:text-gray-300 space-y-4">
                {showDocument === 'privacy' ? (
                  <>
                    <p><strong>1. Collecte des données :</strong> Nous collectons les informations nécessaires à l'utilisation de l'application Vala, y compris vos photos de vêtements et vos préférences stylistiques.</p>
                    <p><strong>2. Utilisation des données :</strong> Les images téléchargées sont analysées par notre IA hi-tech pour vous proposer des tenues personnalisées extrêmement précises. Les vendeurs Pro ont accès aux statistiques de vente anonymisées.</p>
                    <p><strong>3. Partage d'informations :</strong> Vos données personnelles ne sont jamais vendues à des tiers. Les vendeurs Pro n'ont accès qu'aux informations nécessaires à l'expédition en cas de commande ferme.</p>
                    <p><strong>4. Sécurité :</strong> Nous mettons en œuvre des mesures de sécurité standard pour protéger vos données contre tout accès non autorisé.</p>
                  </>
                ) : (
                  <>
                    <p><strong>1. Acceptation des conditions :</strong> En utilisant l'application Vala, vous acceptez ces présentes conditions d'utilisation.</p>
                    <p><strong>2. Profils Utilisateurs :</strong> Le profil Standard est gratuit. Le profil Vendeur Pro requiert un paiement unique de frais d'activation.</p>
                    <p><strong>3. Ventes et Transactions :</strong> Vala agit comme intermédiaire entre les vendeurs et les acheteurs, mais ne peut être tenue responsable des défauts des produits physiques vendus via la plateforme.</p>
                    <p><strong>4. Contenu utilisateur :</strong> Vous êtes responsable des éléments visuels que vous téléchargez sur la plateforme et vous garantissez en posséder les droits (copyrights).</p>
                  </>
                )}
              </div>
              <button 
                onClick={() => setShowDocument('none')}
                className="w-full mt-6 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium py-3 rounded-xl hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors"
              >
                J'ai compris
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

const NavItem = ({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) => {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
        active 
          ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 shadow-md' 
          : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white'
      }`}
    >
      {icon}
      <span className="font-medium text-sm">{label}</span>
    </button>
  );
}

const ClothingCard = ({ image, name, category, brand }: { image: string, name: string, category: string, brand?: string }) => {
  return (
    <div className="group cursor-pointer">
      <div className="bg-white dark:bg-[#1a1c23] rounded-2xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-800 h-48 md:h-[220px] mb-3 relative transition-colors">
        <img src={image} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 dark:group-hover:bg-black/30 transition-colors"></div>
        <div className="absolute top-2 right-2 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
          <Sparkles className="w-3.5 h-3.5 text-gray-900 dark:text-white" />
        </div>
        {brand && (
           <div className="absolute top-2 left-2 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm px-2 py-1 rounded-md shadow-sm border border-gray-200 dark:border-gray-700">
             <span className="text-[10px] font-bold text-gray-800 dark:text-gray-200 uppercase tracking-widest">{brand}</span>
           </div>
        )}
      </div>
      <h5 className="text-sm font-semibold text-gray-900 dark:text-white truncate">{name}</h5>
      <p className="text-[11px] font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mt-0.5">{category}</p>
    </div>
  );
}

export default App;
