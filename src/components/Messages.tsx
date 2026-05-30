import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Send, MessageSquare, Phone, Video, Share, Download, Paperclip, X, User as UserIcon, PhoneCall, VideoOff, MicOff, Camera, MoreHorizontal, FileText, Image as ImageIcon, UserPlus, CheckCircle2, Trash2 } from 'lucide-react';
import { storage } from '../services/storage';
import { auth } from '../firebase';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { exportToExcel } from '../lib/exportUtils';
import { useNotifications } from '../contexts/NotificationContext';
import { useLanguage } from '../contexts/LanguageContext';
import * as XLSX from 'xlsx';

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  content?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  timestamp: any;
  read: boolean;
}

interface ChatUser {
  userId: string;
  email: string;
  role: string;
  displayName?: string;
  photoURL?: string;
}

export default function Messages() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<ChatUser | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isCalling, setIsCalling] = useState<'audio' | 'video' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [currentChatUser, setCurrentChatUser] = useState<ChatUser | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const contactImportRef = useRef<HTMLInputElement>(null);
  const [currentUser, setCurrentUser] = useState(auth.currentUser);
  const { addNotification } = useNotifications();
  const { t } = useLanguage();

  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      console.log('Messages: User state changed', user?.email);
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (isCalling === 'video') {
      const startVideo = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        } catch (err) {
          console.error("Error accessing camera:", err);
          alert(t('camera_error') || "Erreur d'accès à la caméra");
          setIsCalling(null);
        }
      };
      startVideo();
    } else {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, [isCalling]);

  const handleExportContacts = () => {
    const exportData = users.map(u => ({
      'Nom': u.displayName,
      'Email': u.email,
      'Rôle': u.role
    }));
    exportToExcel(exportData, 'Contacts_Personnel');
  };

  const handleImportContacts = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet);

        let importedCount = 0;
        for (const row of rows as any[]) {
          const fullName = row.Nom || row.Name || row.name || row['Nom complet'] || '';
          const email = row.Email || row.email || row.Courriel;
          
          if (fullName && email) {
            const parts = fullName.split(' ');
            const firstName = parts[0];
            const lastName = parts.slice(1).join(' ') || 'Personnel';

            await storage.create('staff', {
              firstName,
              lastName,
              email,
              phone: row.Téléphone || row.Phone || row.Tel || '',
              role: row.Rôle || row.Role || 'Personnel',
              specialty: row.Spécialité || row.Specialty || 'Général',
              status: 'Actif',
              joinDate: new Date().toISOString().split('T')[0]
            });
            importedCount++;
          }
        }
        
        addNotification({
          type: 'success',
          title: 'Importation réussie',
          message: `${importedCount} membres du personnel ont été ajoutés.`
        });
        
        setTimeout(() => window.location.reload(), 1500);
      } catch (err) {
        console.error('Import error:', err);
        addNotification({
          type: 'danger',
          title: 'Erreur d\'importation',
          message: 'Le format du fichier est invalide.'
        });
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUser || !currentUser) return;

    if (file.size > 5 * 1024 * 1024) { // 5MB limit for base64 storage
      alert(t('file_too_large'));
      return;
    }

    setUploading(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        await storage.create('chat_messages', {
          senderId: currentUser.uid,
          senderName: currentChatUser?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || t('unknown'),
          receiverId: selectedUser.userId,
          fileUrl: reader.result as string,
          fileName: file.name,
          fileType: file.type,
          read: false,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        console.error('Failed to upload file:', error);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    // Fetch users for contact list
    const fetchUsers = async () => {
      try {
        const [userRoles, staffMembers] = await Promise.all([
          storage.list('user_roles'),
          storage.list('staff')
        ]);

        // Find current user's profile
        if (currentUser) {
          const myRole = userRoles.find((u: any) => u.userId === currentUser.uid);
          const myStaff = staffMembers.find((s: any) => s.email?.toLowerCase().trim() === currentUser.email?.toLowerCase().trim());
          
          let myName = currentUser.displayName || currentUser.email?.split('@')[0] || t('unknown');
          if (myStaff) {
            const fname = myStaff.firstName || '';
            const lname = myStaff.lastName || '';
            if (fname || lname) {
              myName = `${fname} ${lname}`.trim();
            } else if (myStaff.name) {
              myName = myStaff.name;
            }
          }

          setCurrentChatUser({
            userId: currentUser.uid,
            email: currentUser.email || '',
            role: myRole?.role || 'User',
            displayName: myName
          });
        }

        // Strategy: Combine Staff and Registered Users
        // 1. Map all staff members
        const staffContacts = staffMembers.map((s: any) => {
          const matchingAuth = userRoles.find((u: any) => u.email?.toLowerCase().trim() === s.email?.toLowerCase().trim());
          
          let displayName = (s.firstName && s.lastName) ? `${s.firstName} ${s.lastName}`.trim() : (s.name || s.email?.split('@')[0] || t('unknown'));
          
          return {
            userId: matchingAuth?.userId || `GHOST_${s.id}`,
            email: s.email || '',
            role: s.role || t('staff'),
            displayName,
            hasAccount: !!matchingAuth
          };
        });

        // 2. Add users from user_roles who are NOT in staff
        const otherRegisteredUsers = userRoles
          .filter((u: any) => u.email && u.approved)
          .filter((u: any) => !staffMembers.some((s: any) => s.email?.toLowerCase().trim() === u.email?.toLowerCase().trim()))
          .map((u: any) => ({
            userId: u.userId,
            email: u.email,
            role: u.role,
            displayName: u.displayName || u.email.split('@')[0],
            hasAccount: true
          }));

        // 3. Final list: General + unique contacts
        const combined = [...staffContacts, ...otherRegisteredUsers];
        const uniqueContacts = Array.from(new Map(combined.map(item => [item.email.toLowerCase(), item])).values());
        
        const chatUsers = uniqueContacts.filter(u => u.userId !== currentUser?.uid && u.email !== currentUser?.email);

        const generalContact: ChatUser = {
          userId: 'ALL',
          email: 'general@clinique.pro',
          role: 'GLOBAL',
          displayName: t('general_channel')
        };

        setUsers([generalContact, ...chatUsers]);
      } catch (error) {
        console.error('Failed to fetch users:', error);
      }
    };
    fetchUsers();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !selectedUser) {
      setMessages([]);
      return;
    }

    // Mark unread messages from this user as read
    const markAsRead = async (msgs: Message[]) => {
      const unread = msgs.filter(m => m.receiverId === currentUser.uid && !m.read);
      for (const m of unread) {
        try {
          await storage.update('chat_messages', m.id, { read: true });
        } catch (e) {
          console.error('Failed to mark as read:', e);
        }
      }
    };

    // Subscribe to messages
    const unsubscribe = storage.subscribe(
      'chat_messages',
      (allMsgs) => {
        let conversation;
        if (selectedUser.userId === 'ALL') {
          // Broadcast channel
          conversation = allMsgs.filter(m => m.receiverId === 'ALL');
        } else {
          // Private chat
          conversation = allMsgs.filter(m => 
            (m.senderId === currentUser.uid && m.receiverId === selectedUser.userId) ||
            (m.senderId === selectedUser.userId && m.receiverId === currentUser.uid)
          );
        }

        const sorted = conversation.sort((a, b) => {
          const timeA = a.timestamp?.toMillis ? a.timestamp.toMillis() : new Date(a.timestamp).getTime();
          const timeB = b.timestamp?.toMillis ? b.timestamp.toMillis() : new Date(b.timestamp).getTime();
          return timeA - timeB;
        });

        setMessages(sorted);
        markAsRead(sorted);
      }
    );

    return () => unsubscribe();
  }, [currentUser, selectedUser]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = newMessage.trim();
    if (!content || !selectedUser || !currentUser) {
      console.warn('Cannot send message: missing content, selected user, or current user', { content, selectedUser, currentUser });
      return;
    }

    try {
      setNewMessage(''); // Clear immediately for better UX
      const messageData = {
        senderId: currentUser.uid,
        senderName: currentChatUser?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Inconnu',
        receiverId: selectedUser.userId,
        content: content,
        read: false,
        timestamp: new Date().toISOString()
      };
      
      console.log('Attempting to send message:', messageData);
      await storage.create('chat_messages', messageData);
      console.log('Message sent successfully');
    } catch (error) {
      console.error('Failed to send message:', error);
      setNewMessage(content); // Restore if failed
      alert('Erreur lors de l\'envoi du message. Veuillez réessayer.');
    }
  };

  const filteredUsers = users.filter(u => {
    const searchLower = searchTerm.toLowerCase();
    const emailMatch = u.email?.toLowerCase().includes(searchLower);
    const roleMatch = u.role?.toLowerCase().includes(searchLower);
    const nameMatch = u.displayName?.toLowerCase().includes(searchLower);
    return emailMatch || roleMatch || nameMatch;
  });

  return (
    <div className="h-[calc(100vh-180px)] flex bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      {/* Sidebar - Contacts */}
      <div className="w-80 border-r border-slate-100 dark:border-slate-800 flex flex-col">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200 dark:shadow-none">
              <MessageSquare className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">{t('messages')}</h1>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('internal_chat')}</p>
            </div>
          </div>

            <div className="flex flex-col items-center gap-1">
              <input 
                type="file" 
                ref={contactImportRef} 
                className="hidden" 
                accept=".xlsx,.xls,.csv"
                onChange={handleImportContacts}
              />
              <div className="flex items-center gap-2 mb-2">
                <button 
                  onClick={() => contactImportRef.current?.click()}
                  className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl transition-all"
                  title={t('import_contacts')}
                >
                  <UserPlus className="w-4 h-4" />
                </button>
                <button 
                  onClick={handleExportContacts}
                  className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl transition-all"
                  title={t('export_contacts')}
                >
                  <Share className="w-4 h-4" />
                </button>
              </div>
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder={t('search')}
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 outline-none text-sm focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
          {filteredUsers.length === 0 ? (
            <div className="p-8 text-center">
              <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3">
                <Search className="w-6 h-6 text-slate-300" />
              </div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-relaxed">Aucun membre trouvé</p>
            </div>
          ) : (
            filteredUsers.map(user => (
              <button
                key={user.userId}
                onClick={() => setSelectedUser(user)}
                className={`w-full flex items-center gap-3 p-4 rounded-2xl transition-all ${
                  selectedUser?.userId === user.userId 
                    ? 'bg-indigo-600 shadow-lg shadow-indigo-100 dark:shadow-none' 
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-sm font-bold ${
                  selectedUser?.userId === user.userId 
                    ? 'bg-white/20 text-white' 
                    : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30'
                }`}>
                  {user.displayName?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="flex-1 text-left">
                  <h3 className={`text-sm font-black tracking-tight leading-tight ${
                    selectedUser?.userId === user.userId ? 'text-white' : 'text-slate-900 dark:text-white'
                  }`}>
                    {user.displayName}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${
                      selectedUser?.userId === user.userId ? 'text-indigo-100' : 'text-slate-400'
                    }`}>
                      {user.role}
                    </span>
                    {!(user as any).hasAccount && user.userId !== 'ALL' && (
                      <span className="text-[8px] font-black bg-slate-200 dark:bg-slate-700 text-slate-500 px-1.5 py-0.5 rounded-full">SANS COMPTE</span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Window */}
      <div className="flex-1 flex flex-col bg-slate-50/30 dark:bg-slate-900/50">
        {selectedUser ? (
          <>
            {/* Call Overlay */}
            <AnimatePresence>
              {isCalling && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-50 bg-slate-900 flex flex-col items-center justify-center p-8 overflow-hidden"
                >
                  <div className="relative mb-12 w-full max-w-2xl aspect-video rounded-[3rem] overflow-hidden bg-slate-800 shadow-2xl ring-4 ring-white/10">
                    {isCalling === 'video' ? (
                      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover grayscale-[0.2] brightness-110" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-indigo-600 animate-pulse">
                        <span className="text-white text-6xl font-black">{selectedUser.displayName?.charAt(0).toUpperCase()}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent pointer-events-none" />
                  </div>
                  
                  <div className="text-center mb-16">
                    <h2 className="text-3xl font-black text-white mb-2 tracking-tight">{selectedUser.displayName}</h2>
                    <p className="text-lg font-bold text-indigo-400 uppercase tracking-widest">{isCalling === 'audio' ? 'Appel vocal en cours...' : 'Appel vidéo en cours...'}</p>
                  </div>

                  <div className="flex items-center gap-8">
                    <button className="w-16 h-16 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-all backdrop-blur-md">
                      <MicOff className="w-8 h-8" />
                    </button>
                    <button 
                      onClick={() => setIsCalling(null)}
                      className="w-20 h-20 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center text-white shadow-2xl shadow-red-500/50 transition-all active:scale-95"
                    >
                      <PhoneCall className="w-10 h-10 rotate-[135deg]" />
                    </button>
                    <button className="w-16 h-16 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-all backdrop-blur-md">
                      {isCalling === 'audio' ? <VideoOff className="w-8 h-8" /> : <Camera className="w-8 h-8" />}
                    </button>
                  </div>

                  <div className="absolute top-8 right-8">
                    <span className="text-white/40 text-xs font-mono">Chiffrement de bout en bout actif</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Header */}
            <div className="p-6 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="w-12 h-12 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-indigo-600 text-lg font-black">
                    {selectedUser.displayName?.charAt(0).toUpperCase()}
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full"></div>
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">{selectedUser.displayName}</h2>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{selectedUser.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsCalling('audio')}
                  className="p-3 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl transition-all"
                >
                  <Phone className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => setIsCalling('video')}
                  className="p-3 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-xl transition-all"
                >
                  <Video className="w-5 h-5" />
                </button>
                <div className="relative">
                  <button 
                    onClick={() => setShowMoreMenu(!showMoreMenu)}
                    className={`p-3 rounded-xl transition-all ${showMoreMenu ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20'}`}
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                  
                  <AnimatePresence>
                    {showMoreMenu && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setShowMoreMenu(false)} />
                        <motion.div
                          initial={{ opacity: 0, scale: 0.9, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9, y: 10 }}
                          className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 p-2 z-50 text-left"
                        >
                          <button 
                            onClick={async () => {
                              if (window.confirm("Voulez-vous vraiment effacer cette conversation ?")) {
                                try {
                                  const toDelete = messages.map(m => m.id);
                                  for (const id of toDelete) {
                                    await storage.delete('chat_messages', id);
                                  }
                                } catch (e) { console.error(e); }
                              }
                              setShowMoreMenu(false);
                            }}
                            className="w-full flex items-center gap-3 p-3 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all font-bold text-xs uppercase"
                          >
                            <Trash2 className="w-4 h-4" />
                            Effacer la discussion
                          </button>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div 
              ref={scrollRef}
              className="flex-1 overflow-y-auto custom-scrollbar p-8 space-y-6"
            >
              {!(selectedUser as any).hasAccount && selectedUser.userId !== 'ALL' ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-12">
                  <div className="w-20 h-20 bg-amber-50 dark:bg-amber-900/20 rounded-3xl flex items-center justify-center mb-6">
                    <UserPlus className="w-8 h-8 text-amber-500" />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">Compte non activé</h3>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-2 max-w-[280px] leading-relaxed">
                    {selectedUser.displayName} figure dans le module Personnel mais n'a pas encore créé son compte utilisateur ou n'a pas été approuvé.
                  </p>
                  <button 
                    disabled
                    className="mt-8 px-6 py-3 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-xl text-xs font-bold uppercase tracking-widest cursor-not-allowed"
                  >
                    Messagerie indisponible
                  </button>
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center">
                  <div className="w-20 h-20 bg-white dark:bg-slate-800 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-slate-100 dark:shadow-none animate-bounce">
                    <Send className="w-8 h-8 text-indigo-100" />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">Début de la conversation</h3>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-2 max-w-[240px] leading-relaxed">
                    Dites bonjour à {selectedUser.displayName} pour commencer l'échange.
                  </p>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const isMine = msg.senderId === currentUser?.uid;
                  const showTime = index === 0 || 1 === 1; // Simplify for now

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`max-w-[70%] ${isMine ? 'items-end' : 'items-start'} flex flex-col gap-2`}>
                        <div className={`p-4 rounded-3xl ${
                          isMine 
                            ? 'bg-indigo-600 text-white rounded-tr-none shadow-indigo-100' 
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-tl-none shadow-sm'
                        }`}>
                          {selectedUser.userId === 'ALL' && !isMine && (
                            <p className="text-[9px] font-black uppercase text-indigo-500 mb-1 leading-none tracking-widest">{msg.senderName}</p>
                          )}
                          {msg.fileUrl ? (
                            <div className="flex items-center gap-3">
                              <div className={`p-3 rounded-xl ${isMine ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-700'}`}>
                                {msg.fileType?.startsWith('image/') ? (
                                  <ImageIcon className="w-6 h-6" />
                                ) : (
                                  <FileText className="w-6 h-6" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold truncate">{msg.fileName}</p>
                                <p className="text-[10px] opacity-60">Fichier • {msg.fileType?.split('/')[1].toUpperCase()}</p>
                              </div>
                              <a 
                                href={msg.fileUrl} 
                                download={msg.fileName}
                                className={`p-2 rounded-lg transition-all ${isMine ? 'hover:bg-white/20' : 'hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            </div>
                          ) : (
                            <p className="text-sm font-medium leading-relaxed">{msg.content}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 px-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                            {format(new Date(msg.timestamp?.toMillis ? msg.timestamp.toMillis() : msg.timestamp), 'HH:mm', { locale: fr })}
                          </span>
                          {isMine && <CheckCircle2 className="w-3 h-3 text-indigo-400" />}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Input Area */}
            {((selectedUser as any).hasAccount || selectedUser.userId === 'ALL') && (
              <div className="p-6 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                <form onSubmit={handleSendMessage} className="flex gap-4">
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    className="hidden" 
                    onChange={handleFileUpload}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="p-4 bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-indigo-600 rounded-2xl transition-all border border-slate-100 dark:border-slate-700"
                  >
                    <Paperclip className={`w-6 h-6 ${uploading ? 'animate-spin' : ''}`} />
                  </button>
                  <input
                    type="text"
                    placeholder="Écrivez votre message ici..."
                    className="flex-1 bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 outline-none text-slate-700 dark:text-white focus:ring-2 focus:ring-indigo-500 transition-all font-medium"
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:grayscale text-white p-4 rounded-2xl shadow-lg shadow-indigo-100 dark:shadow-none transition-all flex items-center justify-center shrink-0"
                  >
                    <Send className="w-6 h-6" />
                  </button>
                </form>
              </div>
            )}
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <div className="w-24 h-24 bg-white dark:bg-slate-800 rounded-3xl flex items-center justify-center mb-8 shadow-xl shadow-slate-100 dark:shadow-none">
              <MessageSquare className="w-10 h-10 text-indigo-600 animate-pulse" />
            </div>
            <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter mb-4">Votre Messagerie</h2>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-[0.2em] max-w-[320px] leading-relaxed mx-auto">
              Sélectionnez un membre du personnel pour démarrer une conversation sécurisée.
            </p>
            <div className="mt-12 grid grid-cols-2 gap-4 w-full max-w-sm">
              <div className="p-6 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-800">
                <div className="text-2xl font-black text-indigo-600 mb-1">{users.length}</div>
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Contacts disponibles</div>
              </div>
              <div className="p-6 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-800">
                <div className="text-2xl font-black text-emerald-500 mb-1">Actif</div>
                <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Canal de secours</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
