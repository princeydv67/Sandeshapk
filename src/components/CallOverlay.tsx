import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import { 
  collection, 
  doc, 
  onSnapshot, 
  updateDoc, 
  addDoc, 
  deleteDoc, 
  getDoc,
  setDoc,
  query,
  where,
  arrayUnion,
  getDocs
} from 'firebase/firestore';
import { Call, UserProfile, CallSignal } from '../types';
import { 
  Phone, 
  Video, 
  X, 
  PhoneOff, 
  Mic, 
  MicOff, 
  VideoOff, 
  UserPlus, 
  Grid, 
  Lock, 
  Plus, 
  Users, 
  Maximize2, 
  Minimize2, 
  Video as VideoIcon,
  Volume2,
  MoreHorizontal,
  Share2,
  ChevronLeft,
  Sparkles,
  Circle,
  Square
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Peer from 'simple-peer';
import { cn } from '../lib/utils';
import { useVirtualBackground, BgEffect } from '../hooks/useVirtualBackground';

interface CallOverlayProps {
  incomingCall?: Call;
  outgoingCall?: { targetUsers: UserProfile[]; type: 'voice' | 'video' };
  onClose: () => void;
}

interface PeerConnection {
  peer: Peer.Instance;
  stream: MediaStream | null;
  userId: string;
}

export const CallOverlay: React.FC<CallOverlayProps> = ({ incomingCall, outgoingCall, onClose }) => {
  const { profile } = useAuth();
  const [callState, setCallState] = useState<'idle' | 'calling' | 'ongoing' | 'ended'>('idle');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Map<string, PeerConnection>>(new Map());
  const [participants, setParticipants] = useState<UserProfile[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [timer, setTimer] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [endReason, setEndReason] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showEffects, setShowEffects] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  
  const { effect, applyEffectToStream, stopProcessing, setEffect } = useVirtualBackground();
  const rawStreamRef = useRef<MediaStream | null>(null);

  const callIdRef = useRef<string | null>(incomingCall?.id || null);
  const peersRef = useRef<Map<string, Peer.Instance>>(new Map());
  const currentParticipantsRef = useRef<string[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startRecording = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      
      if (localStream && localStream.getAudioTracks().length > 0) {
        const source = audioCtx.createMediaStreamSource(new MediaStream([localStream.getAudioTracks()[0]]));
        source.connect(dest);
      }
      
      let videoTrack: MediaStreamTrack | null = null;
      if (localStream && localStream.getVideoTracks().length > 0) {
        videoTrack = localStream.getVideoTracks()[0];
      }

      peers.forEach(peerConnection => {
        if (peerConnection.stream) {
          if (peerConnection.stream.getAudioTracks().length > 0) {
            const source = audioCtx.createMediaStreamSource(new MediaStream([peerConnection.stream.getAudioTracks()[0]]));
            source.connect(dest);
          }
          if (!videoTrack && peerConnection.stream.getVideoTracks().length > 0) {
            videoTrack = peerConnection.stream.getVideoTracks()[0];
          }
        }
      });

      const tracks = [...dest.stream.getAudioTracks()];
      if (videoTrack) {
        tracks.push(videoTrack);
      }

      const streamToRecord = new MediaStream(tracks);
      
      let mimeType = 'video/webm; codecs=vp8,opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'video/webm';
      }

      const recorder = new MediaRecorder(streamToRecord, { mimeType });
      recordedChunksRef.current = [];
      
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };
      
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        document.body.appendChild(a);
        a.style.display = 'none';
        a.href = url;
        a.download = `Sandesh-Call-${new Date().toISOString()}.webm`;
        a.click();
        window.URL.revokeObjectURL(url);
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
    } catch (err) {
      console.error("Recording failed", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };
  
  const toggleRecording = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  const startLocalStream = async (type: 'voice' | 'video', retryCount = 0) => {
    try {
      const constraints: MediaStreamConstraints = {
        video: type === 'video' ? {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        } : false,
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      };
      
      console.log(`Requesting media (attempt ${retryCount + 1}) with constraints:`, constraints);
      
      // Check if navigator.mediaDevices exists
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('MEDIA_NOT_SUPPORTED');
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      rawStreamRef.current = mediaStream;
      const processedStream = applyEffectToStream(mediaStream, effect);
      setLocalStream(processedStream);
      setError(null);
      return processedStream;
    } catch (err: any) {
      const errorName = err?.name || 'Error';
      const errorMsg = err?.message || String(err);
      
      if (errorName !== 'NotAllowedError' && errorName !== 'PermissionDeniedError' && !errorMsg.includes('Permission denied')) {
        console.error("Failed to get local stream:", err);
      } else {
        console.warn(`Camera/microphone permission denied (${errorMsg}). Using fallback stream.`);
      }

      // Create an empty fallback stream if permissions are denied
      const createEmptyStream = (isVideo: boolean) => {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const dest = audioCtx.createMediaStreamDestination();
        
        if (isVideo) {
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 480;
          const canvasCtx = canvas.getContext('2d');
          if (canvasCtx) {
            canvasCtx.fillStyle = '#202c33';
            canvasCtx.fillRect(0, 0, 640, 480);
            canvasCtx.font = "24px Arial";
            canvasCtx.fillStyle = '#ffffff';
            canvasCtx.textAlign = "center";
            canvasCtx.fillText("No Camera Access", 320, 240);
          }
          const canvasStream = canvas.captureStream(10);
          return new MediaStream([dest.stream.getAudioTracks()[0], canvasStream.getVideoTracks()[0]]);
        }
        return dest.stream;
      };
      
      // Fallback for simple constraints if complex ones fail
      if (retryCount === 0 && (err.name === 'OverconstrainedError' || err.name === 'TypeError')) {
        return startLocalStream(type, 1);
      }

      const isSecure = window.isSecureContext;
      
      if (err.message === 'MEDIA_NOT_SUPPORTED' || !isSecure || errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError' || errorMsg.includes('Permission denied')) {
        // Fallback to empty stream instead of failing completely
        console.log("Using fallback empty stream due to missing permissions");
        const emptyStream = createEmptyStream(type === 'video');
        setLocalStream(emptyStream);
        return emptyStream;
      }
      
      if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        setError("No camera or microphone found on this device. Please check your hardware connections.");
      } else if (errorName === 'NotReadableError' || errorName === 'TrackStartError') {
        setError("Your camera or microphone is already in use by another application. Please close other apps and try again.");
      } else {
        setError(`Media access failed: ${errorName}. ${errorMsg}`);
      }
      return null;
    }
  };

  const createPeer = (targetUserId: string, initiator: boolean, stream: MediaStream, callId: string) => {
    const peer = new Peer({
      initiator,
      trickle: false,
      stream,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun3.l.google.com:19302' },
          { urls: 'stun:stun4.l.google.com:19302' },
        ]
      }
    });

    peer.on('signal', async (data) => {
      try {
        await addDoc(collection(db, 'calls', callId, 'signals'), {
          from: profile!.uid,
          to: targetUserId,
          signal: data,
          type: initiator ? 'offer' : 'answer',
          timestamp: Date.now()
        });
      } catch (e) {
        console.error("Error sending signal:", e);
      }
    });

    peer.on('stream', (remoteStream) => {
      setPeers((prev: Map<string, PeerConnection>) => {
        const next = new Map(prev);
        const existing = next.get(targetUserId);
        next.set(targetUserId, {
          peer: existing?.peer || peer,
          stream: remoteStream,
          userId: targetUserId
        });
        return next;
      });
    });

    peer.on('error', (err) => console.error('Peer error:', err));
    peer.on('close', () => {
      setPeers(prev => {
        const next = new Map(prev);
        next.delete(targetUserId);
        return next;
      });
    });

    return peer;
  };

  const changeBackgroundEffect = (newEffect: BgEffect) => {
    if (!rawStreamRef.current || !localStream) return;
    
    // Switch effect
    const newStream = applyEffectToStream(rawStreamRef.current, newEffect);
    
    // If we get a different stream back, we need to update the peers
    if (newStream !== localStream && newStream.getVideoTracks().length > 0) {
       const oldVideoTrack = localStream.getVideoTracks()[0];
       const newVideoTrack = newStream.getVideoTracks()[0];
       
       if (oldVideoTrack && newVideoTrack) {
         peersRef.current.forEach(peer => {
           peer.replaceTrack(oldVideoTrack, newVideoTrack, localStream);
         });
       }
       setLocalStream(newStream);
    }
  };

  // Timer logic
  useEffect(() => {
    if (callState === 'ongoing') {
      timerRef.current = setInterval(() => {
        setTimer(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState]);

  // Main Effect
  useEffect(() => {
    const setupCall = async () => {
      if (!profile) return;
      if (incomingCall && callState === 'idle') return; // Wait for acceptance

      const type = incomingCall?.type || outgoingCall?.type || 'voice';
      const stream = await startLocalStream(type);
      if (!stream) {
        // We keep the UI open to show the error overlay with Retry/Cancel buttons
        return;
      }

      let callId = callIdRef.current;
      if (outgoingCall && !callId) {
        const callDoc = doc(collection(db, 'calls'));
        callId = callDoc.id;
        callIdRef.current = callId;

        await setDoc(callDoc, {
          id: callId,
          callerId: profile.uid,
          participants: [profile.uid, ...outgoingCall.targetUsers.map(u => u.uid)],
          type,
          status: 'requesting',
          createdAt: Date.now()
        });
        setCallState('calling');
      } else if (incomingCall && callState === 'ongoing') {
        try {
          await updateDoc(doc(db, 'calls', incomingCall.id), {
            status: 'ongoing'
          });
        } catch (e) {
          console.error("Error updating call status:", e);
        }
      }

      if (!callId) return;

      // Listen for signals
      const qSignals = query(
        collection(db, 'calls', callId, 'signals'),
        where('to', '==', profile.uid)
      );

      const unsubSignals = onSnapshot(qSignals, (snapshot) => {
        snapshot.docChanges().forEach(({ type, doc }) => {
          if (type === 'added') {
            const data = doc.data() as CallSignal;
            const existingPeer = peersRef.current.get(data.from);
            if (existingPeer) {
              existingPeer.signal(data.signal);
            } else if (data.type === 'offer') {
               const p = createPeer(data.from, false, stream, callId!);
               p.signal(data.signal);
               peersRef.current.set(data.from, p);
            }
          }
        });
      });

      // Listen for participants
      let unsubscribeParticipants: () => void = () => {};
      
      const unsubCall = onSnapshot(doc(db, 'calls', callId), async (snapshot) => {
        const data = snapshot.data() as Call;
         if (!data) return;
         if (data.status === 'ended' || data.status === 'rejected' || data.status === 'missed') {
           setCallState('ended');
           setEndReason(
             data.status === 'rejected' ? 'Call rejected' : 
             data.status === 'missed' ? 'Call missed' : 'Call ended'
           );
           setTimeout(onClose, 2000);
           return;
         }

         if (data.status === 'ongoing') {
           setCallState('ongoing');
         }

         const newPids = data.participants.filter(id => id !== profile.uid);
         
         if (newPids.length > 0) {
           unsubscribeParticipants();
           const participantsQuery = query(collection(db, 'users'), where('uid', 'in', newPids));
           unsubscribeParticipants = onSnapshot(participantsQuery, (usersSnap) => {
             setParticipants(usersSnap.docs.map(d => d.data() as UserProfile));
           });
         } else {
           setParticipants([]);
         }

         newPids.forEach(pid => {
           if (!peersRef.current.has(pid)) {
             const isInitiator = profile.uid < pid;
             if (isInitiator) {
               const p = createPeer(pid, true, stream, callId!);
               peersRef.current.set(pid, p);
             }
           }
         });

         currentParticipantsRef.current = newPids;
      });

      return () => {
        unsubSignals();
        unsubCall();
        unsubscribeParticipants();
      };
    };

    setupCall();

    return () => {
      stopProcessing();
      if (rawStreamRef.current) {
        rawStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (localStream) {
        localStream.getTracks().forEach(t => t.stop());
      }
      peersRef.current.forEach(p => p.destroy());
    };
  }, [profile, callState]); // Re-run when callState changes (e.g. from idle to ongoing)

  const toggleScreenShare = async () => {
    if (localStream) {
      try {
        if (localStream.getVideoTracks().some(t => (t as any).label.toLowerCase().includes('screen'))) {
          // Switch back to camera
          const type = incomingCall?.type || outgoingCall?.type || 'voice';
          const cameraStream = await navigator.mediaDevices.getUserMedia({ 
            video: type === 'video', 
            audio: true 
          });
          
          const videoTrack = cameraStream.getVideoTracks()[0];
          const audioTrack = cameraStream.getAudioTracks()[0];
          
          if (videoTrack) {
            const oldVideoTrack = localStream.getVideoTracks()[0];
            if (oldVideoTrack) {
              localStream.removeTrack(oldVideoTrack);
              oldVideoTrack.stop();
            }
            localStream.addTrack(videoTrack);
            
            // Replace track in peers
            peersRef.current.forEach(peer => {
              peer.replaceTrack(oldVideoTrack, videoTrack, localStream);
            });
          }
          
          setIsVideoOff(false);
        } else {
          // Switch to screen share
          if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
            console.error("Screen share error:\nnavigator.mediaDevices.getDisplayMedia is not a function");
            setError("Screen sharing is not supported in this browser or context. Try opening the app in a new tab.");
            return;
          }
          const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          const screenTrack = screenStream.getVideoTracks()[0];
          
          if (screenTrack) {
            const oldVideoTrack = localStream.getVideoTracks()[0];
            if (oldVideoTrack) {
              localStream.removeTrack(oldVideoTrack);
              oldVideoTrack.stop();
            }
            localStream.addTrack(screenTrack);
            
            // Replace track in peers
            peersRef.current.forEach(peer => {
              peer.replaceTrack(oldVideoTrack, screenTrack, localStream);
            });
            
            screenTrack.onended = () => toggleScreenShare(); // Revert on stop sharing
            setIsVideoOff(false);
          }
        }
      } catch (err) {
        console.error("Screen share error:", err);
      }
    }
  };

  const endCall = async (reason = 'Call ended') => {
    if (callIdRef.current) {
      try {
        await updateDoc(doc(db, 'calls', callIdRef.current), { 
          status: 'ended',
          endedAt: Date.now(),
          duration: timer
        });
      } catch (e) {
        console.error("Error ending call:", e);
      }
    }
    setCallState('ended');
    setEndReason(reason);
    setTimeout(onClose, 2000);
  };

  const inviteUser = async (user: UserProfile) => {
    if (!callIdRef.current) return;
    try {
      await updateDoc(doc(db, 'calls', callIdRef.current), {
        participants: arrayUnion(user.uid)
      });
      setShowInvite(false);
    } catch (e) {
      console.error("Error inviting user:", e);
    }
  };

  const toggleMute = () => {
    if (localStream) {
      const audioTrack = localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  // Grid of participants
  const renderParticipantGrid = () => {
    const totalParticipants = peers.size + 1;
    
    return (
      <div className={cn(
        "flex-1 grid gap-6 transition-all duration-700 ease-in-out p-4",
        totalParticipants === 1 ? "grid-cols-1 max-w-2xl mx-auto" :
        totalParticipants === 2 ? "grid-cols-1 md:grid-cols-2" :
        totalParticipants <= 4 ? "grid-cols-2" :
        "grid-cols-2 lg:grid-cols-3"
      )}>
        {/* Local Stream */}
        <motion.div 
          layout
          className="relative bg-[#1d232a] rounded-[40px] overflow-hidden shadow-2xl group border-2 border-transparent hover:border-[#00a884]/60 transition-all flex items-center justify-center aspect-video"
        >
          {isVideo && !isVideoOff ? (
            <video 
              ref={v => { if (v) v.srcObject = localStream; }} 
              autoPlay 
              muted 
              playsInline 
              className="w-full h-full object-cover scale-x-[-1]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-6 bg-gradient-to-br from-[#121b22] to-[#1d232a]">
              <div className="relative">
                <div className="absolute inset-0 bg-[#00a884] rounded-full blur-2xl opacity-20 animate-pulse"></div>
                <img src={profile?.photoURL} className="w-32 h-32 rounded-full border-4 border-[#00a884] shadow-2xl relative z-10" alt="You" />
                {isMuted && (
                  <div className="absolute -bottom-1 -right-1 bg-red-500 p-2.5 rounded-full border-4 border-[#1d232a] shadow-lg z-20">
                    <MicOff className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
              <div className="text-center z-10">
                <span className="text-white text-lg font-bold block">You</span>
                <span className="text-[#00a884] text-[10px] uppercase font-bold tracking-[0.2em]">{isMuted ? 'Muted' : 'Speaking'}</span>
              </div>
            </div>
          )}
          <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full text-white text-[10px] font-bold uppercase tracking-widest border border-white/10">
            Me
          </div>
        </motion.div>

        {/* Remote Streams */}
        {Array.from(peers).map(([uid, connection]) => (
          <RemoteVideo 
            key={uid} 
            stream={connection.stream} 
            user={participants.find(u => u.uid === uid)}
            isVideo={isVideo}
          />
        ))}
      </div>
    );
  };

  const isVideo = (incomingCall?.type || outgoingCall?.type) === 'video';

  return (
    <motion.div 
      layout
      onClick={() => isMinimized && setIsMinimized(false)}
      className={cn(
        "fixed z-50 bg-[#0b141a] flex flex-col items-center overflow-hidden font-sans transition-all duration-300",
        isMinimized 
          ? "bottom-6 lg:bottom-12 right-6 lg:right-12 w-[280px] sm:w-[320px] h-[180px] sm:h-[200px] rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] cursor-pointer ring-1 ring-white/10 hover:ring-white/30 z-[100]" 
          : "inset-0"
      )}
    >
      {/* Background Pattern/Doodles */}
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none" style={{ backgroundImage: 'url("https://www.transparenttextures.com/patterns/dark-matter.png")' }}></div>
      
      {/* Dynamic Background Blur */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#00a884] rounded-full blur-[150px] opacity-[0.07] animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#00a884] rounded-full blur-[150px] opacity-[0.07] animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      {/* Header */}
      {!isMinimized && (
        <div className="w-full p-6 flex items-center justify-between z-20">
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-white transition-colors">
            <ChevronLeft className="w-8 h-8" />
          </button>
          
          <div className="flex flex-col items-center">
            <h2 className="text-white font-bold text-xl drop-shadow-md">
              {participants.length > 0 ? (
                participants.length === 1 ? participants[0].displayName : `Group (${participants.length + 1})`
              ) : outgoingCall?.targetUsers[0]?.displayName || '+977 971-3178413'}
            </h2>
            <p className="text-white/60 text-sm font-medium">
              {callState === 'calling' ? 'Ringing...' : 
               callState === 'ongoing' ? formatTime(timer) : 
               incomingCall ? 'Incoming call...' : 'Connecting...'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => setIsMinimized(true)} className="p-2 hover:bg-white/10 rounded-full text-white transition-colors">
              <Minimize2 className="w-6 h-6" />
            </button>
            <button onClick={() => setShowInvite(true)} className="p-2 hover:bg-white/10 rounded-full text-white transition-colors">
              <UserPlus className="w-6 h-6 font-bold" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className={cn("flex-1 flex flex-col items-center justify-center w-full relative z-10", !isMinimized && "px-6")}>
        <AnimatePresence mode="wait">
          {callState === 'ongoing' && isVideo ? (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full h-full"
            >
              {renderParticipantGrid()}
            </motion.div>
          ) : (
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="flex flex-col items-center gap-8"
            >
              <div className="relative">
                {/* Large Pulsing Background Circle */}
                <div className="absolute inset-0 scale-150 bg-white/5 rounded-full blur-3xl animate-pulse"></div>
                
                <div className={cn(
                  "rounded-full border-[8px] sm:border-[10px] border-[#202c33] overflow-hidden shadow-2xl relative z-10",
                  isMinimized ? "w-24 h-24" : "w-36 h-36 sm:w-56 sm:h-56"
                )}>
                  <img 
                    src={participants[0]?.photoURL || outgoingCall?.targetUsers[0]?.photoURL || profile?.photoURL} 
                    className="w-full h-full object-cover" 
                    alt="User" 
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Minimized Quick Actions (Unmute/End) */}
        {isMinimized && callState === 'ongoing' && (
          <div className="absolute bottom-3 flex items-center justify-center gap-4 w-full z-20">
            <button 
              onClick={(e) => { e.stopPropagation(); toggleMute(); }}
              className={cn("p-2 rounded-full backdrop-blur-md", isMuted ? "bg-rose-500/80 text-white" : "bg-black/50 text-white/80 hover:bg-black/70")}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); endCall(); }}
              className="p-2 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white backdrop-blur-md"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Control Panel */}
      {!isMinimized && (
        <div className="w-full px-3 sm:px-4 pb-6 sm:pb-12 z-20">
        <motion.div 
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", damping: 20 }}
          className="w-full max-w-lg mx-auto bg-[#182229]/95 backdrop-blur-3xl rounded-[32px] sm:rounded-[48px] p-5 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10"
        >
          {incomingCall && callState === 'idle' ? (
             <div className="flex flex-col items-center gap-6 sm:gap-8 py-2 sm:py-4">
               <div className="flex items-center gap-12 sm:gap-20">
                  <div className="flex flex-col items-center gap-3 sm:gap-4">
                    <motion.button 
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={async () => {
                        try {
                          await updateDoc(doc(db, 'calls', incomingCall.id), { status: 'rejected' });
                        } catch (err) {
                          console.error(err);
                        }
                        setCallState('ended');
                        setEndReason('Call rejected');
                        setTimeout(onClose, 2000);
                      }} 
                      className="w-16 h-16 sm:w-20 sm:h-20 bg-rose-600 rounded-full flex items-center justify-center shadow-[0_8px_25px_rgba(225,29,72,0.4)] transition-all ring-4 ring-rose-600/20"
                    >
                      <PhoneOff className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
                    </motion.button>
                    <span className="text-white font-bold text-sm tracking-wide">Decline</span>
                  </div>
                  <div className="flex flex-col items-center gap-3 sm:gap-4">
                    <motion.button 
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      animate={{ scale: [1, 1.05, 1] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      onClick={async () => {
                        const stream = await startLocalStream(incomingCall.type);
                        if (stream) setCallState('ongoing');
                      }} 
                      className="w-16 h-16 sm:w-20 sm:h-20 bg-[#00a884] rounded-full flex items-center justify-center shadow-[0_8px_25px_rgba(0,168,132,0.4)] transition-all ring-4 ring-[#00a884]/20"
                    >
                      {incomingCall.type === 'video' ? <VideoIcon className="w-8 h-8 sm:w-10 sm:h-10 text-white" /> : <Phone className="w-8 h-8 sm:w-10 sm:h-10 text-white" />}
                    </motion.button>
                    <span className="text-white font-bold text-sm tracking-wide">Accept</span>
                  </div>
               </div>
             </div>
          ) : (
            <div className="flex flex-col gap-6 sm:gap-10">
              {/* Main Controls Row */}
              <div className="flex items-center justify-between px-1 sm:px-2 gap-2">
                <div className="flex flex-col items-center gap-2 sm:gap-3">
                  <motion.button 
                    whileHover={{ backgroundColor: '#2a3942' }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setIsSpeakerOn((prev) => !prev)}
                    className={cn(
                      "w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all border",
                      isSpeakerOn
                        ? "bg-[#00a884]/20 border-[#00a884]/40 text-[#00a884]"
                        : "bg-[#202c33] border-white/5 text-white"
                    )}
                  >
                    <Volume2 className="w-6 h-6 sm:w-7 sm:h-7" />
                  </motion.button>
                  <span className={cn("text-[10px] uppercase font-black tracking-widest", isSpeakerOn ? "text-[#00a884]" : "text-white/40")}>Speaker</span>
                </div>
                
                <div className="flex flex-col items-center gap-2 sm:gap-3">
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={toggleVideo}
                    className={cn(
                      "w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all border shadow-lg",
                      isVideoOff 
                        ? "bg-amber-500 border-amber-400 text-white shadow-amber-500/20" 
                        : "bg-[#202c33] border-white/5 hover:bg-[#2a3942] text-white"
                    )}
                  >
                    {isVideoOff ? <VideoOff className="w-6 h-6 sm:w-7 sm:h-7" /> : <VideoIcon className="w-6 h-6 sm:w-7 sm:h-7" />}
                  </motion.button>
                  <span className={cn("text-[10px] uppercase font-black tracking-widest", isVideoOff ? "text-amber-500" : "text-white/40")}>Video</span>
                </div>

                <div className="flex flex-col items-center gap-2 sm:gap-3">
                  <motion.button 
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={toggleMute}
                    className={cn(
                      "w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all border shadow-lg",
                      isMuted 
                        ? "bg-rose-500 border-rose-400 text-white shadow-rose-500/20" 
                        : "bg-[#202c33] border-white/5 hover:bg-[#2a3942] text-white"
                    )}
                  >
                    {isMuted ? <MicOff className="w-6 h-6 sm:w-7 sm:h-7" /> : <Mic className="w-6 h-6 sm:w-7 sm:h-7" />}
                  </motion.button>
                  <span className={cn("text-[10px] uppercase font-black tracking-widest", isMuted ? "text-rose-500" : "text-white/40")}>Mute</span>
                </div>

                <div className="flex flex-col items-center gap-2 sm:gap-3">
                  <motion.button 
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => endCall()}
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-rose-600 border border-rose-500 text-white flex items-center justify-center transition-all shadow-[0_10px_30px_rgba(225,29,72,0.4)]"
                  >
                    <PhoneOff className="w-6 h-6 sm:w-8 sm:h-8 rotate-[135deg]" />
                  </motion.button>
                  <span className="text-rose-500 text-[10px] uppercase font-black tracking-widest">End Call</span>
                </div>
              </div>

              {/* Secondary Controls Row */}
              <div className="flex items-center justify-center gap-8 sm:gap-12 pt-3 border-t border-white/5">
                <div className="relative">
                  <button onClick={() => setShowEffects(!showEffects)} className={cn("flex flex-col items-center gap-2 transition-colors group", showEffects ? "text-white" : "text-white/50 hover:text-white")}>
                    <div className={cn("w-10 h-10 rounded-full flex items-center justify-center transition-all", showEffects ? "bg-white/20" : "bg-white/5 group-hover:bg-white/10")}>
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-widest">Effects</span>
                  </button>
                  
                  {/* Effects Popup */}
                  <AnimatePresence>
                    {showEffects && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-4 bg-[#233138] rounded-2xl shadow-xl border border-white/10 p-2 flex flex-col gap-1 w-40 z-50"
                      >
                        <button 
                          onClick={() => { changeBackgroundEffect('none'); setShowEffects(false); }}
                          className={cn("px-4 py-2.5 text-sm font-medium rounded-xl text-left transition-colors", effect === 'none' ? "bg-[#00a884] text-white" : "text-white hover:bg-white/5")}
                        >
                          No Effect
                        </button>
                        <button 
                          onClick={() => { changeBackgroundEffect('blur'); setShowEffects(false); }}
                          className={cn("px-4 py-2.5 text-sm font-medium rounded-xl text-left transition-colors", effect === 'blur' ? "bg-[#00a884] text-white" : "text-white hover:bg-white/5")}
                        >
                          Blur Background
                        </button>
                        <button 
                          onClick={() => { changeBackgroundEffect('image'); setShowEffects(false); }}
                          className={cn("px-4 py-2.5 text-sm font-medium rounded-xl text-left transition-colors", effect === 'image' ? "bg-[#00a884] text-white" : "text-white hover:bg-white/5")}
                        >
                          Virtual Image
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button 
                  onClick={toggleRecording}
                  className={cn("flex flex-col items-center gap-2 transition-colors group", isRecording ? "text-red-500" : "text-white/50 hover:text-white")}
                >
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center transition-all", isRecording ? "bg-red-500/20 shadow-[0_0_15px_rgba(239,68,68,0.5)]" : "bg-white/5 group-hover:bg-white/10")}>
                    {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Circle className="w-5 h-5 fill-current" />}
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest">{isRecording ? "Stop" : "Record"}</span>
                </button>

                <button 
                  onClick={toggleScreenShare}
                  className="flex flex-col items-center gap-2 text-white/50 hover:text-white transition-colors group"
                >
                  <div className="w-10 h-10 rounded-full bg-white/5 group-hover:bg-white/10 flex items-center justify-center transition-all">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest">Share</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
      )}

      {/* Call Ended Text Overlay */}
      <AnimatePresence>
        {callState === 'ended' && endReason && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="absolute top-[40%] left-1/2 -translate-x-1/2 z-50 bg-[#111b21]/90 backdrop-blur-md px-8 py-4 rounded-3xl shadow-2xl border border-white/10"
          >
            <p className="text-white font-bold text-xl tracking-wide text-center">
              {endReason}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Overlay */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-50 bg-[#233138]/95 backdrop-blur-xl px-6 py-6 rounded-[32px] shadow-2xl flex flex-col items-center gap-4 border border-red-500/30 max-w-[90%] w-[340px] text-center"
          >
            <div className="bg-red-500/20 p-4 rounded-3xl">
              <MicOff className="w-8 h-8 text-red-500" />
            </div>
            <div className="space-y-1">
              <p className="text-white font-bold text-lg">Media Access Issue</p>
              <p className="text-white/60 text-sm leading-relaxed px-2">
                {error}
              </p>
            </div>
            <div className="flex flex-col gap-3 w-full pt-2">
              <button 
                onClick={() => {
                  setError(null);
                  const type = incomingCall?.type || outgoingCall?.type || 'voice';
                  startLocalStream(type);
                }} 
                className="w-full bg-[#00a884] hover:bg-[#008f6f] text-white py-3 rounded-2xl font-bold transition-all active:scale-95 shadow-lg flex items-center justify-center gap-2"
              >
                Try Again
              </button>

              <p className="text-xs text-white/50 px-2">
                Ensure microphone and camera permissions are allowed in your browser site settings.
              </p>

              <button 
                onClick={() => { setError(null); onClose(); }} 
                className="w-full bg-white/10 hover:bg-white/20 text-white py-3 rounded-2xl font-bold transition-all active:scale-95 border border-white/5"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Invite Popup */}
      <AnimatePresence>
        {showInvite && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center p-4">
            <motion.div 
              initial={{ y: 100, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 100, opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#233138] rounded-[32px] overflow-hidden shadow-2xl flex flex-col max-h-[85vh] border border-white/5"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-[#1d272e]">
                <div className="space-y-1">
                  <h2 className="text-2xl font-bold text-white">Add contact</h2>
                  <p className="text-white/40 text-xs font-medium">Invite more people to the encrypted call</p>
                </div>
                <button onClick={() => setShowInvite(false)} className="p-2 hover:bg-white/5 rounded-full text-white/50 hover:text-white transition-colors"><X /></button>
              </div>
              <InviteList onInvite={inviteUser} alreadyIn={currentParticipantsRef.current} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const RemoteVideo: React.FC<{ stream: MediaStream | null; user?: UserProfile; isVideo: boolean }> = ({ stream, user, isVideo }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <motion.div 
      layout
      className="relative bg-[#1d232a] rounded-[40px] overflow-hidden shadow-2xl group border-2 border-transparent hover:border-[#00a884]/40 transition-all flex items-center justify-center aspect-video"
    >
      {isVideo && stream && stream.getVideoTracks().length > 0 ? (
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-6 bg-gradient-to-br from-[#121b22] to-[#1d232a]">
          <div className="relative">
            <div className="absolute inset-0 bg-white rounded-full blur-2xl opacity-5"></div>
            <img src={user?.photoURL || "https://wa.me/avatar"} className="w-32 h-32 rounded-full border-4 border-white/10 shadow-2xl relative z-10" alt={user?.displayName} />
            <div className="absolute -bottom-1 -right-1 bg-[#00a884] p-2.5 rounded-full border-4 border-[#1d232a] shadow-lg z-20 animate-pulse">
              <Mic className="w-4 h-4 text-white" />
            </div>
          </div>
          <div className="text-center z-10">
            <span className="text-white text-lg font-bold block">{user?.displayName || "Participant"}</span>
            <span className="text-[#00a884] text-[10px] uppercase font-bold tracking-[0.2em]">{stream ? 'Connected' : 'Connecting...'}</span>
          </div>
        </div>
      )}
      <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md px-4 py-1.5 rounded-full text-white text-[10px] font-bold uppercase tracking-widest border border-white/10">
        {user?.displayName || "Guest"}
      </div>
    </motion.div>
  );
};

const InviteList: React.FC<{ onInvite: (u: UserProfile) => void; alreadyIn: string[] }> = ({ onInvite, alreadyIn }) => {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const { profile } = useAuth();

  useEffect(() => {
    const fetchUsers = async () => {
      const snap = await getDocs(collection(db, 'users'));
      setUsers(snap.docs.map(doc => doc.data() as UserProfile).filter(u => u.uid !== profile?.uid));
    };
    fetchUsers();
  }, [profile]);

  const filteredUsers = users.filter(u => 
    u.displayName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col bg-[#233138] overflow-hidden">
      <div className="p-4">
         <input 
           type="text" 
           placeholder="Search contacts..." 
           className="w-full bg-[#1d272e] rounded-2xl h-12 px-6 text-white text-sm outline-none border border-white/5 focus:border-[#00a884]/40 transition-all"
           value={search}
           onChange={(e) => setSearch(e.target.value)}
         />
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
        {filteredUsers.map(user => {
          const isIn = alreadyIn.includes(user.uid);
          return (
            <div 
              key={user.uid}
              onClick={() => !isIn && onInvite(user)}
              className={cn(
                "flex items-center gap-4 p-4 rounded-[24px] transition-all",
                isIn ? "opacity-30 cursor-not-allowed" : "hover:bg-white/5 cursor-pointer active:scale-[0.98]"
              )}
            >
              <img src={user.photoURL} alt={user.displayName} className="w-14 h-14 rounded-full border-2 border-white/5" />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-white text-base truncate">{user.displayName}</h3>
                <p className="text-xs text-white/40 truncate font-medium">{user.status}</p>
              </div>
              {!isIn && (
                <div className="w-10 h-10 bg-[#00a884]/10 rounded-full flex items-center justify-center transition-transform group-hover:scale-110">
                  <Plus className="w-6 h-6 text-[#00a884]" />
                </div>
              )}
            </div>
          );
        })}
        {filteredUsers.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center space-y-4">
             <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center">
               <Users className="w-8 h-8 text-white/20" />
             </div>
             <p className="text-white/30 font-medium">No contacts found</p>
          </div>
        )}
      </div>
    </div>
  );
};
