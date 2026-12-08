import React, { useState } from 'react';
import {
  auth,
  googleProvider,
} from '../firebase';
import {
  signInWithPopup,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth';
import {
  Lock,
  Sun,
  Moon,
  HelpCircle,
  ShieldCheck,
  X,
  Loader2,
  CheckCheck,
  Mic,
  Video,
  Phone,
  ArrowRight,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '../lib/utils';

type LanguageKey = 'English' | 'हिन्दी' | 'Español' | 'Français';

const COPY: Record<
  LanguageKey,
  {
    subtitleTop: string;
    heading: string;
    subheading: string;
    step1Title: string;
    step1Body: string;
    step2Title: string;
    step2Body: string;
    step3Title: string;
    step3Body: string;
    staySignedIn: string;
    continueGoogle: string;
    signingIn: string;
    newAccountHint: string;
    e2eeNotice: string;
    needHelp: string;
    helpTitle: string;
    helpBody1: string;
    helpBody2: string;
    helpBody3: string;
    gotIt: string;
    previewMsg1: string;
    previewMsg2: string;
    previewMsg3: string;
  }
> = {
  English: {
    subtitleTop: 'Simple. Reliable. Private.',
    heading: 'Log in or sign up for Sandesh',
    subheading: 'Connect instantly on mobile and desktop using your Google account.',
    step1Title: 'Continue with Google',
    step1Body: 'Select your Google account to sign in or create a new Sandesh profile automatically.',
    step2Title: 'Real-time profile sync',
    step2Body: 'Your name, photo, and chats stay synchronized across all your sessions.',
    step3Title: 'Add real-time contacts',
    step3Body: 'Find friends by email or phone number to message, share media, and call live.',
    staySignedIn: 'Keep me signed in on this browser',
    continueGoogle: 'Continue with Google',
    signingIn: 'Signing in with Google...',
    newAccountHint: 'New to Sandesh? Continuing with Google creates your account automatically.',
    e2eeNotice: 'Your personal messages are end-to-end encrypted',
    needHelp: 'Need help?',
    helpTitle: 'Signing in to Sandesh with Google',
    helpBody1: 'Click "Continue with Google" and pick the Google account you want to use for Sandesh. Both new sign-ups and returning log-ins use the same secure flow.',
    helpBody2: 'If the sign-in window does not open, allow pop-ups for this site in your browser bar and try again.',
    helpBody3: 'Once inside, open Contacts to add friends by their Google email or phone number and see their live online status.',
    gotIt: 'Got it',
    previewMsg1: 'Hey! Just joined Sandesh with Google.',
    previewMsg2: 'Added you to my contacts. Voice and video calls are live too!',
    previewMsg3: 'Awesome, works seamlessly on my phone and laptop.',
  },
  हिन्दी: {
    subtitleTop: 'सरल। विश्वसनीय। निजी।',
    heading: 'संदेश में लॉग इन या साइन अप करें',
    subheading: 'अपने Google खाते से मोबाइल और डेस्कटॉप पर तुरंत जुड़ें।',
    step1Title: 'Google से जारी रखें',
    step1Body: 'लॉग इन करने या नया संदेश प्रोफ़ाइल बनाने के लिए अपना Google खाता चुनें।',
    step2Title: 'रियल-टाइम प्रोफ़ाइल सिंक',
    step2Body: 'आपका नाम, फ़ोटो और चैट सभी सत्रों में तुरंत सिंक रहते हैं।',
    step3Title: 'रियल-टाइम कॉन्टैक्ट्स जोड़ें',
    step3Body: 'ईमेल या फ़ोन नंबर से दोस्तों को जोड़ें और लाइव चैट व कॉल शुरू करें।',
    staySignedIn: 'इस ब्राउज़र में लॉग इन रहें',
    continueGoogle: 'Google के साथ जारी रखें',
    signingIn: 'Google से साइन इन हो रहा है...',
    newAccountHint: 'संदेश पर नए हैं? Google से जारी रखने पर आपका खाता अपने आप बन जाता है।',
    e2eeNotice: 'आपके निजी संदेश एंड-टू-एंड एन्क्रिप्टेड हैं',
    needHelp: 'मदद चाहिए?',
    helpTitle: 'Google से संदेश में साइन इन करना',
    helpBody1: '"Google के साथ जारी रखें" पर क्लिक करें और अपना Google खाता चुनें। नए और मौजूदा दोनों उपयोगकर्ताओं के लिए यही प्रक्रिया है।',
    helpBody2: 'यदि साइन-इन विंडो न खुले, तो ब्राउज़र में पॉप-अप की अनुमति दें और पुनः प्रयास करें।',
    helpBody3: 'अंदर आने के बाद, कॉन्टैक्ट्स खोलकर ईमेल या फ़ोन से दोस्तों को जोड़ें और उनकी लाइव स्थिति देखें।',
    gotIt: 'समझ गया',
    previewMsg1: 'नमस्ते! अभी Google से संदेश जॉइन किया।',
    previewMsg2: 'आपको कॉन्टैक्ट्स में जोड़ लिया है। वॉइस और वीडियो कॉल भी लाइव हैं!',
    previewMsg3: 'बढ़िया, यह फ़ोन और लैपटॉप दोनों पर तेज़ी से चलता है।',
  },
  Español: {
    subtitleTop: 'Simple. Confiable. Privado.',
    heading: 'Inicia sesión o regístrate en Sandesh',
    subheading: 'Conéctate al instante desde móvil y escritorio con tu cuenta de Google.',
    step1Title: 'Continuar con Google',
    step1Body: 'Elige tu cuenta de Google para iniciar sesión o crear tu perfil automáticamente.',
    step2Title: 'Sincronización en tiempo real',
    step2Body: 'Tu nombre, foto y conversaciones se mantienen sincronizados en todo momento.',
    step3Title: 'Agrega contactos en vivo',
    step3Body: 'Busca amigos por correo o teléfono para chatear y hacer llamadas en tiempo real.',
    staySignedIn: 'Mantener sesión iniciada en este navegador',
    continueGoogle: 'Continuar con Google',
    signingIn: 'Iniciando sesión con Google...',
    newAccountHint: '¿Nuevo en Sandesh? Al continuar con Google tu cuenta se crea automáticamente.',
    e2eeNotice: 'Tus mensajes personales están cifrados de extremo a extremo',
    needHelp: '¿Necesitas ayuda?',
    helpTitle: 'Iniciar sesión en Sandesh con Google',
    helpBody1: 'Haz clic en "Continuar con Google" y selecciona tu cuenta. Tanto el registro como el inicio de sesión usan el mismo flujo seguro.',
    helpBody2: 'Si la ventana emergente no se abre, permite las ventanas emergentes en tu navegador e inténtalo de nuevo.',
    helpBody3: 'Dentro de la app, abre Contactos para agregar amigos por su correo de Google o número.',
    gotIt: 'Entendido',
    previewMsg1: '¡Hola! Acabo de entrar a Sandesh con Google.',
    previewMsg2: 'Ya te agregué a mis contactos. ¡Las llamadas también funcionan en vivo!',
    previewMsg3: 'Genial, va perfecto tanto en móvil como en PC.',
  },
  Français: {
    subtitleTop: 'Simple. Fiable. Privé.',
    heading: 'Connexion ou inscription à Sandesh',
    subheading: 'Échangez instantanément sur mobile et ordinateur avec votre compte Google.',
    step1Title: 'Continuer avec Google',
    step1Body: 'Choisissez votre compte Google pour vous connecter ou créer votre profil automatiquement.',
    step2Title: 'Synchronisation en temps réel',
    step2Body: 'Votre nom, photo et discussions restent synchronisés sur vos appareils.',
    step3Title: 'Contacts en temps réel',
    step3Body: 'Ajoutez vos proches par e-mail ou téléphone pour discuter et appeler en direct.',
    staySignedIn: 'Rester connecté sur ce navigateur',
    continueGoogle: 'Continuer avec Google',
    signingIn: 'Connexion avec Google...',
    newAccountHint: 'Nouveau sur Sandesh ? Votre compte est créé automatiquement via Google.',
    e2eeNotice: 'Vos messages personnels sont chiffrés de bout en bout',
    needHelp: "Besoin d'aide ?",
    helpTitle: 'Se connecter à Sandesh avec Google',
    helpBody1: 'Cliquez sur « Continuer avec Google » et sélectionnez votre compte. Inscription et connexion utilisent le même accès sécurisé.',
    helpBody2: "Si la fenêtre ne s'ouvre pas, autorisez les fenêtres contextuelles pour ce site et réessayez.",
    helpBody3: 'Une fois connecté, ouvrez Contacts pour ajouter des amis par e-mail Google ou numéro.',
    gotIt: 'Compris',
    previewMsg1: 'Salut ! Je viens de rejoindre Sandesh avec Google.',
    previewMsg2: 'Ajouté à mes contacts. Les appels audio et vidéo sont actifs aussi !',
    previewMsg3: 'Super fluide sur téléphone et ordinateur.',
  },
};

const LANGUAGES: LanguageKey[] = ['English', 'हिन्दी', 'Español', 'Français'];

export const Login: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageKey>(() => {
    const saved = localStorage.getItem('sandesh_language') as LanguageKey | null;
    return saved && COPY[saved] ? saved : 'English';
  });

  const t = COPY[selectedLanguage];

  const handleLanguageSelect = (lang: LanguageKey) => {
    setSelectedLanguage(lang);
    localStorage.setItem('sandesh_language', lang);
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      try {
        await setPersistence(
          auth,
          keepSignedIn ? browserLocalPersistence : browserSessionPersistence
        );
      } catch (persistErr) {
        console.warn('Auth persistence fallback:', persistErr);
      }
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before completing. Click Continue with Google to try again.');
      } else if (err?.code === 'auth/popup-blocked') {
        setError('Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.');
      } else {
        setError('Google sign-in could not complete. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#fcf5eb] dark:bg-[#0b141a] text-[#111b21] dark:text-[#e9edef] transition-colors duration-200 flex flex-col font-sans custom-scrollbar">
      {/* Top WhatsApp Green Header Strip */}
      <header className="w-full bg-[#00a884] dark:bg-[#111b21] dark:border-b dark:border-white/5 min-h-[190px] sm:min-h-[216px] px-4 sm:px-8 pt-6 pb-20 shrink-0">
        <div className="max-w-[960px] w-full mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm shrink-0">
              <svg viewBox="0 0 24 24" className="w-6 h-6 fill-[#00a884]" aria-hidden="true">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-5.46-4.45-9.92-9.91-9.92zm0 18.15c-1.52 0-3-.4-4.31-1.16l-.31-.18-3.2.84.85-3.12-.2-.32a8.214 8.214 0 0 1-1.26-4.42c0-4.54 3.7-8.24 8.24-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.54-3.7 8.24-8.25 8.24zm4.52-6.17c-.25-.12-1.47-.72-1.7-.8-.23-.08-.4-.12-.57.12-.17.25-.66.8-.81.97-.15.17-.3.19-.55.07-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.17-.25.25-.42.08-.17.04-.32-.02-.45-.06-.12-.57-1.37-.78-1.88-.2-.49-.41-.43-.57-.43h-.49c-.17 0-.45.06-.68.32-.23.25-.89.87-.89 2.12 0 1.25.91 2.46 1.04 2.63.12.17 1.8 2.75 4.36 3.85.61.26 1.09.42 1.46.54.61.2 1.17.17 1.61.1.49-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.23-.18-.48-.3z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-white font-semibold tracking-tight text-lg leading-tight whitespace-nowrap">
                Sandesh
              </span>
              <span className="text-white/85 dark:text-[#8696a0] text-xs whitespace-nowrap">
                {t.subtitleTop}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="min-h-[44px] px-3 text-white/95 dark:text-[#e9edef] hover:bg-white/10 rounded-full flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">{t.needHelp}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 dark:bg-[#202c33] hover:bg-white/25 dark:hover:bg-[#2a3942] text-white flex items-center justify-center transition-colors shrink-0"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered WhatsApp Card */}
      <main className="max-w-[960px] w-full mx-auto px-3 sm:px-6 -mt-14 sm:-mt-16 mb-8 z-10 flex-1 flex flex-col">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="bg-white dark:bg-[#111b21] rounded-2xl sm:rounded-3xl shadow-xl border border-black/10 dark:border-white/10 overflow-hidden flex flex-col"
        >
          {error && (
            <div
              role="alert"
              className="bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 px-5 sm:px-8 py-3 text-xs sm:text-sm flex items-center justify-between gap-3"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="p-1.5 hover:opacity-75 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] items-stretch">
            {/* Left Column: WhatsApp-style Sign Up / Login with Google */}
            <div className="p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-[30px] font-semibold text-[#111b21] dark:text-[#e9edef] leading-tight text-balance">
                    {t.heading}
                  </h1>
                  <p className="text-sm sm:text-[15px] text-[#54656f] dark:text-[#aebac1] leading-relaxed">
                    {t.subheading}
                  </p>
                </div>

                {/* Numbered WhatsApp Steps */}
                <ol className="space-y-4 text-sm sm:text-[15px] text-[#3b4a54] dark:text-[#aebac1]">
                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 rounded-full border border-[#00a884]/40 text-[#00a884] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <div>
                      <p className="font-medium text-[#111b21] dark:text-[#e9edef]">
                        {t.step1Title}
                      </p>
                      <p className="text-[13px] text-[#54656f] dark:text-[#8696a0] mt-0.5 leading-relaxed">
                        {t.step1Body}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 rounded-full border border-[#00a884]/40 text-[#00a884] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <div>
                      <p className="font-medium text-[#111b21] dark:text-[#e9edef]">
                        {t.step2Title}
                      </p>
                      <p className="text-[13px] text-[#54656f] dark:text-[#8696a0] mt-0.5 leading-relaxed">
                        {t.step2Body}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3.5">
                    <span className="w-6 h-6 rounded-full border border-[#00a884]/40 text-[#00a884] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <div>
                      <p className="font-medium text-[#111b21] dark:text-[#e9edef]">
                        {t.step3Title}
                      </p>
                      <p className="text-[13px] text-[#54656f] dark:text-[#8696a0] mt-0.5 leading-relaxed">
                        {t.step3Body}
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              {/* Primary Google Auth Action */}
              <div className="space-y-4 pt-2 border-t border-black/5 dark:border-white/5">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-[13px] text-[#54656f] dark:text-[#8696a0] min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={keepSignedIn}
                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                    className="w-4 h-4 rounded text-[#00a884] focus:ring-[#00a884] accent-[#00a884] cursor-pointer"
                  />
                  <span>{t.staySignedIn}</span>
                </label>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-70 text-white font-semibold text-[15px] transition-all shadow-md active:scale-[0.99] flex items-center justify-center gap-3"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                      <span>{t.signingIn}</span>
                    </>
                  ) : (
                    <>
                      <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm">
                        <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          />
                        </svg>
                      </span>
                      <span className="whitespace-nowrap">{t.continueGoogle}</span>
                      <ArrowRight className="w-4 h-4 ml-auto opacity-90 shrink-0" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column: WhatsApp Live Chat Preview */}
            <div className="bg-[#efeae2] dark:bg-[#0b141a] border-t md:border-t-0 md:border-l border-black/5 dark:border-white/5 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="bg-white dark:bg-[#111b21] rounded-2xl border border-black/5 dark:border-white/10 shadow-sm overflow-hidden">
                {/* Preview Chat Top Header */}
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-4 py-3 flex items-center justify-between border-b border-black/5 dark:border-white/5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#00a884] text-white font-semibold text-sm flex items-center justify-center shrink-0">
                      S
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111b21] dark:text-[#e9edef] truncate">
                        Sandesh
                      </p>
                      <p className="text-[11px] text-[#00a884] font-medium">
                        online
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[#54656f] dark:text-[#aebac1]">
                    <Video className="w-4 h-4" />
                    <Phone className="w-4 h-4" />
                  </div>
                </div>

                {/* Preview Chat Messages */}
                <div className="bg-[#efeae2] dark:bg-[#0b141a] p-4 space-y-2.5 text-[13px]">
                  <div className="max-w-[85%] bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] px-3 py-2 rounded-xl rounded-tl-sm shadow-xs">
                    <p className="leading-snug">{t.previewMsg1}</p>
                    <span className="block text-right text-[10px] text-[#667781] dark:text-[#8696a0] mt-1 tabular-nums">
                      10:41 AM
                    </span>
                  </div>

                  <div className="max-w-[85%] ml-auto bg-[#d9fdd3] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] px-3 py-2 rounded-xl rounded-tr-sm shadow-xs">
                    <p className="leading-snug">{t.previewMsg2}</p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <span className="text-[10px] text-[#667781] dark:text-[#aebac1] tabular-nums">
                        10:42 AM
                      </span>
                      <CheckCheck className="w-3.5 h-3.5 text-[#53bdeb]" />
                    </div>
                  </div>

                  <div className="max-w-[85%] bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] px-3 py-2 rounded-xl rounded-tl-sm shadow-xs">
                    <p className="leading-snug">{t.previewMsg3}</p>
                    <span className="block text-right text-[10px] text-[#667781] dark:text-[#8696a0] mt-1 tabular-nums">
                      10:42 AM
                    </span>
                  </div>
                </div>

                {/* Preview Composer Bar */}
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] px-3 py-2.5 flex items-center gap-2 border-t border-black/5 dark:border-white/5">
                  <div className="flex-1 bg-white dark:bg-[#2a3942] rounded-full px-3.5 py-1.5 text-xs text-[#667781] dark:text-[#8696a0]">
                    Type a message
                  </div>
                  <div className="w-8 h-8 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0">
                    <Mic className="w-4 h-4" />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-[#54656f] dark:text-[#8696a0] text-center">
                <ShieldCheck className="w-4 h-4 text-[#00a884] shrink-0" />
                <span>Real-time chats, voice notes, status &amp; calls</span>
              </div>
            </div>
          </div>

          {/* Bottom Info Bar */}
          <div className="bg-[#f7f8fa] dark:bg-[#182229] border-t border-black/5 dark:border-white/5 px-6 sm:px-10 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#54656f] dark:text-[#8696a0]">
            <span>{t.newAccountHint}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <Lock className="w-3.5 h-3.5 text-[#00a884]" />
              <span>{t.e2eeNotice}</span>
            </div>
          </div>
        </motion.div>

        {/* Footer */}
        <footer className="mt-8 mb-4 text-center text-xs text-[#54656f] dark:text-[#8696a0] space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-5 font-medium">
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => handleLanguageSelect(lang)}
                className={cn(
                  'py-1 hover:text-[#00a884] transition-colors whitespace-nowrap',
                  selectedLanguage === lang ? 'font-semibold text-[#00a884] underline underline-offset-4' : ''
                )}
              >
                {lang}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#667781] dark:text-[#8696a0] pt-2 border-t border-black/5 dark:border-white/5">
            <span>© {new Date().getFullYear()} Sandesh</span>
            <span aria-hidden="true">·</span>
            <span>Simple · Reliable · Private</span>
          </div>
        </footer>
      </main>

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#202c33] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-black/10 dark:border-white/10 space-y-5">
            <div className="flex items-center justify-between border-b border-black/5 dark:border-white/10 pb-3">
              <h3 className="font-semibold text-base text-[#111b21] dark:text-[#e9edef]">
                {t.helpTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                aria-label="Close help"
                className="p-2 hover:bg-black/5 dark:hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-[#3b4a54] dark:text-[#aebac1] leading-relaxed">
              <p>{t.helpBody1}</p>
              <p>{t.helpBody2}</p>
              <p>{t.helpBody3}</p>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold text-sm transition-colors"
              >
                {t.gotIt}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
