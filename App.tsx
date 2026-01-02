
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Plus, 
  ChevronRight,
  TrendingUp,
  Droplets,
  Clock,
  Trash2,
  Baby,
  History,
  BrainCircuit,
  BarChart3,
  Users,
  Calendar,
  Share2,
  Utensils,
  Camera,
  Image as ImageIcon,
  X,
  Heart,
  Mic,
  MicOff,
  Loader2,
  ShieldCheck,
  RotateCcw
} from 'lucide-react';
import { format, isSameDay, isWithinInterval, endOfWeek, addDays, differenceInMinutes } from 'date-fns';
import { zhCN } from 'date-fns/locale/zh-CN';
import { LogType, LogEntry, BabyProfile, FeedingType, DiaperType, PhotoEntry } from './types';
import { TABS, LOG_TYPE_CONFIG, MOCK_USERS } from './constants';
import { analyzeBabyLogs, processVoiceLog, transcribeAudio } from './services/geminiService';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const syncChannel = new BroadcastChannel('baby_tracker_sync');

// --- 语音录音 Hook ---
const useVoiceRecorder = (onComplete: (base64: string) => void) => {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(',')[1];
          onComplete(base64);
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start recording", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  return { isRecording, startRecording, stopRecording };
};

// --- 记录表单组件 ---
interface LogFormProps {
  onAdd: (type: LogType, details: any) => void;
  onClose: () => void;
}

const LogForm: React.FC<LogFormProps> = ({ onAdd, onClose }) => {
  const [selectedType, setSelectedType] = useState<LogType>(LogType.FEEDING);
  const [formData, setFormData] = useState<any>({});
  const [isProcessing, setIsProcessing] = useState(false);

  const { isRecording, startRecording, stopRecording } = useVoiceRecorder(async (base64) => {
    setIsProcessing(true);
    const result = await processVoiceLog(base64);
    if (result && result.type && result.details) {
      setSelectedType(result.type as LogType);
      setFormData(result.details);
    }
    setIsProcessing(false);
  });

  const calculateSleepDuration = (start: string, end: string) => {
    if (!start || !end) return 0;
    const now = new Date();
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    let startDate = new Date(now);
    startDate.setHours(startH, startM, 0, 0);
    let endDate = new Date(now);
    endDate.setHours(endH, endM, 0, 0);
    if (endDate < startDate) endDate = addDays(endDate, 1);
    return differenceInMinutes(endDate, startDate);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let finalDetails = { ...formData };
    if (selectedType === LogType.SLEEP) {
      finalDetails.duration = calculateSleepDuration(formData.startTime, formData.endTime);
    }
    onAdd(selectedType, finalDetails);
    onClose();
  };

  const renderFields = () => {
    switch (selectedType) {
      case LogType.FEEDING:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">喂养方式</label>
              <select 
                className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                value={formData.type || ""}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                required
              >
                <option value="" disabled>选择类型</option>
                <option value={FeedingType.BREAST}>母乳</option>
                <option value={FeedingType.BOTTLE}>奶瓶</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">奶量 (ml)</label>
              <input 
                type="number" 
                required
                value={formData.amount || ""}
                className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                placeholder="输入毫升数"
                onChange={(e) => setFormData({ ...formData, amount: parseInt(e.target.value) })}
              />
            </div>
          </div>
        );
      case LogType.SLEEP:
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">开始时间</label>
                <input 
                  type="time" 
                  required
                  value={formData.startTime || ""}
                  className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">结束时间</label>
                <input 
                  type="time" 
                  required
                  value={formData.endTime || ""}
                  className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                  onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                />
              </div>
            </div>
            {formData.startTime && formData.endTime && (
              <div className="bg-indigo-50 p-3 rounded-xl text-center">
                <p className="text-xs font-bold text-indigo-600">
                  自动计算时长: {calculateSleepDuration(formData.startTime, formData.endTime)} 分钟
                </p>
              </div>
            )}
          </div>
        );
      case LogType.DIAPER:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">情况</label>
              <select 
                className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                value={formData.type || ""}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                required
              >
                <option value="" disabled>选择尿布状态</option>
                {Object.values(DiaperType).map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
        );
      case LogType.SOLIDS:
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">食物名称</label>
              <input 
                type="text" 
                required
                value={formData.food || ""}
                className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                placeholder="例如：牛油果泥"
                onChange={(e) => setFormData({ ...formData, food: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">反应/摄入量</label>
              <input 
                type="text" 
                value={formData.amount || ""}
                className="mt-1 block w-full rounded-xl border-gray-200 shadow-sm focus:ring-indigo-500 bg-gray-50 p-3"
                placeholder="表现很棒"
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              />
            </div>
          </div>
        );
      default:
        return <p className="text-gray-500 italic">更多功能开发中...</p>;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-4">
      <div className="bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl animate-slide-up relative">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-3">
            <h3 className="text-2xl font-bold text-gray-800">新纪录</h3>
            <button 
              onMouseDown={startRecording}
              onMouseUp={stopRecording}
              onMouseLeave={stopRecording}
              onTouchStart={startRecording}
              onTouchEnd={stopRecording}
              className={`p-2 rounded-full transition-all ${
                isRecording ? 'bg-red-500 text-white scale-110 animate-pulse' : 'bg-indigo-50 text-indigo-600'
              } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
              title="按住说话"
              disabled={isProcessing}
            >
              {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            {isRecording && <span className="text-xs font-bold text-red-500 animate-pulse">正在听...</span>}
            {isProcessing && <span className="text-xs font-bold text-indigo-500">正在分析语音...</span>}
          </div>
          <button onClick={onClose} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex space-x-2 overflow-x-auto pb-6 scrollbar-hide">
          {Object.values(LogType).map((type) => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`flex-shrink-0 px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
                selectedType === type 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
              }`}
            >
              {LOG_TYPE_CONFIG[type].label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit}>
          {renderFields()}
          <button 
            type="submit"
            className="w-full mt-8 bg-indigo-600 text-white font-bold py-4 rounded-2xl hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all"
          >
            保存记录
          </button>
        </form>
      </div>
    </div>
  );
};

// --- 照片上传组件 ---
interface PhotoUploadFormProps {
  onAdd: (url: string, description: string, date: string) => void;
  onClose: () => void;
}

const PhotoUploadForm: React.FC<PhotoUploadFormProps> = ({ onAdd, onClose }) => {
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [preview, setPreview] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isRecording, startRecording, stopRecording } = useVoiceRecorder(async (base64) => {
    setIsTranscribing(true);
    const text = await transcribeAudio(base64);
    if (text) setDescription(prev => prev ? `${prev} ${text}` : text);
    setIsTranscribing(false);
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (preview) {
      onAdd(preview, description, date);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-4">
      <div className="bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl animate-slide-up">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-2xl font-bold text-gray-800">上传宝宝瞬间</h3>
          <button onClick={onClose} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div 
            onClick={() => fileInputRef.current?.click()}
            className="w-full aspect-square bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center cursor-pointer overflow-hidden relative group"
          >
            {preview ? (
              <>
                <img src={preview} className="w-full h-full object-cover" alt="Preview" />
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                   <Camera className="text-white w-10 h-10" />
                </div>
              </>
            ) : (
              <>
                <Camera className="w-12 h-12 text-slate-300 mb-2" />
                <p className="text-sm font-bold text-slate-400">点击上传照片</p>
              </>
            )}
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*" 
              onChange={handleFileChange}
              required
            />
          </div>

          <div className="relative">
            <div className="flex justify-between items-center mb-1">
              <label className="block text-sm font-bold text-gray-700">瞬间描述</label>
              <button
                type="button"
                onMouseDown={startRecording}
                onMouseUp={stopRecording}
                onMouseLeave={stopRecording}
                onTouchStart={startRecording}
                onTouchEnd={stopRecording}
                className={`flex items-center space-x-1 px-3 py-1 rounded-full transition-all ${
                  isRecording ? 'bg-red-500 text-white' : 'bg-indigo-50 text-indigo-600'
                }`}
              >
                {isTranscribing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mic className="w-3 h-3" />}
                <span className="text-[10px] font-black">{isRecording ? '正在录音...' : '语音输入'}</span>
              </button>
            </div>
            <textarea 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-50 rounded-2xl p-4 border-none focus:ring-indigo-500 font-bold"
              placeholder={isTranscribing ? "正在识别语音..." : "记录这一刻..."}
              rows={3}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">日期</label>
            <input 
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-slate-50 rounded-2xl p-4 border-none focus:ring-indigo-500 font-bold"
              required
            />
          </div>

          <button 
            type="submit"
            className="w-full bg-indigo-600 text-white font-bold py-4 rounded-2xl hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all flex items-center justify-center space-x-2"
          >
            <Heart className="w-5 h-5 fill-current" />
            <span>发布瞬间</span>
          </button>
        </form>
      </div>
    </div>
  );
};

// --- 主应用 ---
export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [showLogForm, setShowLogForm] = useState(false);
  const [showPhotoForm, setShowPhotoForm] = useState(false);
  
  // 持久化当前用户索引
  const [currentUserIdx, setCurrentUserIdx] = useState<number>(() => {
    const saved = localStorage.getItem('current_user_idx');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [reportRange, setReportRange] = useState<'daily' | 'weekly'>('daily');

  const babyProfile: BabyProfile = {
    name: "小饭团",
    birthday: "2024-05-15",
    gender: "BOY"
  };

  const currentUser = MOCK_USERS[currentUserIdx];

  // 监听用户身份变化并保存
  useEffect(() => {
    localStorage.setItem('current_user_idx', currentUserIdx.toString());
  }, [currentUserIdx]);

  // 数据初始化加载
  useEffect(() => {
    const savedLogs = localStorage.getItem('baby_logs_v2');
    if (savedLogs) setLogs(JSON.parse(savedLogs));

    const savedPhotos = localStorage.getItem('baby_photos_v1');
    if (savedPhotos) setPhotos(JSON.parse(savedPhotos));

    const handleSync = (e: MessageEvent) => {
      if (e.data.type === 'SYNC_LOGS') setLogs(e.data.payload);
      if (e.data.type === 'SYNC_PHOTOS') setPhotos(e.data.payload);
      if (e.data.type === 'SYNC_USER') setCurrentUserIdx(e.data.payload);
    };
    syncChannel.addEventListener('message', handleSync);
    return () => syncChannel.removeEventListener('message', handleSync);
  }, []);

  const updateLogs = (newLogs: LogEntry[]) => {
    setLogs(newLogs);
    localStorage.setItem('baby_logs_v2', JSON.stringify(newLogs));
    syncChannel.postMessage({ type: 'SYNC_LOGS', payload: newLogs });
  };

  const updatePhotos = (newPhotos: PhotoEntry[]) => {
    setPhotos(newPhotos);
    localStorage.setItem('baby_photos_v1', JSON.stringify(newPhotos));
    syncChannel.postMessage({ type: 'SYNC_PHOTOS', payload: newPhotos });
  };

  const switchUser = () => {
    const nextIdx = (currentUserIdx + 1) % MOCK_USERS.length;
    setCurrentUserIdx(nextIdx);
    syncChannel.postMessage({ type: 'SYNC_USER', payload: nextIdx });
  };

  const clearAllData = () => {
    if (confirm("确定要清空所有数据吗？此操作无法撤销。")) {
      updateLogs([]);
      updatePhotos([]);
      localStorage.removeItem('baby_logs_v2');
      localStorage.removeItem('baby_photos_v1');
      alert("数据已清空");
    }
  };

  const handleAddLog = (type: LogType, details: any) => {
    const entry: LogEntry = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      type,
      details,
      userId: currentUser.id,
      userName: currentUser.name
    };
    updateLogs([entry, ...logs]);
  };

  const handleAddPhoto = (url: string, description: string, date: string) => {
    const entry: PhotoEntry = {
      id: Date.now().toString(),
      url,
      description,
      date,
      uploaderId: currentUser.id,
      uploaderName: currentUser.name
    };
    updatePhotos([entry, ...photos]);
  };

  const handleDeleteLog = (id: string) => {
    updateLogs(logs.filter(l => l.id !== id));
  };

  const handleDeletePhoto = (id: string) => {
    updatePhotos(photos.filter(p => p.id !== id));
  };

  // AI 咨询逻辑保持不变...
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleAiAsk = async () => {
    if (!aiQuestion.trim()) return;
    setIsAnalyzing(true);
    const res = await analyzeBabyLogs(logs, aiQuestion);
    setAiResponse(res);
    setIsAnalyzing(false);
  };

  // --- 统计计算 ---
  const todayLogs = logs.filter(l => isSameDay(new Date(l.timestamp), new Date()));
  const weekLogs = logs.filter(l => isWithinInterval(new Date(l.timestamp), {
    start: addDays(endOfWeek(new Date()), -6),
    end: endOfWeek(new Date())
  }));

  const stats = useMemo(() => {
    const target = reportRange === 'daily' ? todayLogs : weekLogs;
    return {
      milk: target.filter(l => l.type === LogType.FEEDING).reduce((a, b) => a + ((b.details as any).amount || 0), 0),
      sleep: target.filter(l => l.type === LogType.SLEEP).reduce((a, b) => a + ((b.details as any).duration || 0), 0),
      diapers: target.filter(l => l.type === LogType.DIAPER).length,
      solids: target.filter(l => l.type === LogType.SOLIDS).length,
    };
  }, [logs, reportRange]);

  const chartData = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const date = addDays(new Date(), -(6 - i));
      const dayLogs = logs.filter(l => isSameDay(new Date(l.timestamp), date));
      return {
        name: format(date, 'MM-dd'),
        milk: dayLogs.filter(l => l.type === LogType.FEEDING).reduce((a, b) => a + ((b.details as any).amount || 0), 0),
        sleep: Math.round((dayLogs.filter(l => l.type === LogType.SLEEP).reduce((a, b) => a + ((b.details as any).duration || 0), 0) / 60) * 10) / 10,
        diapers: dayLogs.filter(l => l.type === LogType.DIAPER).length
      };
    });
  }, [logs]);

  const diaperData = useMemo(() => {
    const counts: any = {};
    logs.filter(l => l.type === LogType.DIAPER).forEach(l => {
      const t = (l.details as any).type;
      counts[t] = (counts[t] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [logs]);

  return (
    <div className="min-h-screen pb-24 md:pb-0 md:pl-20 bg-slate-50 flex flex-col font-['Quicksand']">
      <header className="sticky top-0 bg-white/80 backdrop-blur-md shadow-sm px-6 py-4 flex justify-between items-center z-40 border-b border-slate-100">
        <div className="flex items-center space-x-4">
          <div className="relative group cursor-pointer" onClick={switchUser}>
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg transition-transform active:scale-90 ${currentUser.color}`}>
              {currentUser.name[0]}
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-green-500 border-2 border-white rounded-full"></div>
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800 tracking-tight">{babyProfile.name}</h1>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                {currentUser.name} (已登录)
              </span>
            </div>
          </div>
        </div>
        <button 
          onClick={() => activeTab === 'gallery' ? setShowPhotoForm(true) : setShowLogForm(true)}
          className="bg-indigo-600 text-white p-3 rounded-2xl shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-95 transition-all"
        >
          <Plus className="w-6 h-6" />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto p-4 md:p-10 max-w-5xl mx-auto w-full">
        {/* Dashboard 内容保持不变... */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { icon: <Droplets className="text-blue-500" />, val: `${stats.milk}ml`, label: '今日喂奶', bg: 'bg-blue-50' },
                { icon: <Clock className="text-indigo-500" />, val: `${stats.sleep}m`, label: '今日睡眠', bg: 'bg-indigo-50' },
                { icon: <Baby className="text-emerald-500" />, val: stats.diapers, label: '尿布更换', bg: 'bg-emerald-50' },
                { icon: <Utensils className="text-orange-500" />, val: stats.solids, label: '辅食次数', bg: 'bg-orange-50' },
              ].map((s, i) => (
                <div key={i} className="bg-white p-5 rounded-[2rem] shadow-sm border border-slate-100 group hover:border-indigo-200 transition-all">
                  <div className={`w-10 h-10 ${s.bg} rounded-xl flex items-center justify-center mb-3`}>{s.icon}</div>
                  <p className="text-2xl font-black text-slate-800">{s.val}</p>
                  <p className="text-xs text-slate-400 font-bold">{s.label}</p>
                </div>
              ))}
            </div>

            {photos.length > 0 && (
              <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                <div className="flex justify-between items-center mb-6">
                   <h3 className="text-xl font-black text-slate-800 flex items-center">
                     <ImageIcon className="w-6 h-6 mr-3 text-pink-500" />
                     近期瞬间
                   </h3>
                   <button onClick={() => setActiveTab('gallery')} className="text-xs font-bold text-indigo-600">查看相册</button>
                </div>
                <div className="flex space-x-4 overflow-x-auto pb-2 scrollbar-hide">
                  {photos.slice(0, 5).map(photo => (
                    <div key={photo.id} className="flex-shrink-0 w-32 group cursor-pointer" onClick={() => setActiveTab('gallery')}>
                      <div className="aspect-square rounded-2xl overflow-hidden mb-2 shadow-sm">
                        <img src={photo.url} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                      </div>
                      <p className="text-[10px] text-slate-400 font-bold truncate">{photo.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-xl font-black text-slate-800 flex items-center">
                  <Clock className="w-6 h-6 mr-3 text-indigo-500" />
                  家庭实时动态
                </h3>
                <span className="text-xs font-bold text-slate-400">最近 4 条</span>
              </div>
              <div className="space-y-6">
                {logs.slice(0, 4).map(log => (
                  <div key={log.id} className="flex items-start space-x-4 p-4 rounded-3xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100 group">
                    <div className={`p-3 rounded-2xl ${LOG_TYPE_CONFIG[log.type].color}`}>
                      {LOG_TYPE_CONFIG[log.type].icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between">
                        <p className="font-black text-slate-800 text-sm">{LOG_TYPE_CONFIG[log.type].label}</p>
                        <p className="text-[10px] font-bold text-slate-300">{format(new Date(log.timestamp), 'HH:mm')}</p>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {log.type === LogType.FEEDING && `${(log.details as any).amount}ml (${(log.details as any).type === FeedingType.BOTTLE ? '奶瓶' : '母乳'})`}
                        {log.type === LogType.SLEEP && `${(log.details as any).startTime} - ${(log.details as any).endTime} (${(log.details as any).duration}分钟)`}
                        {log.type === LogType.DIAPER && `状态：${(log.details as any).type}`}
                        {log.type === LogType.SOLIDS && `尝试了：${(log.details as any).food}`}
                      </p>
                      <div className="flex items-center mt-2 space-x-2">
                         <span className={`w-1.5 h-1.5 rounded-full ${MOCK_USERS.find(u => u.id === log.userId)?.color || 'bg-slate-300'}`}></span>
                         <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">由 {log.userName || '未知'} 记录</span>
                      </div>
                    </div>
                  </div>
                ))}
                {logs.length === 0 && <p className="text-center text-slate-300 py-10 italic">还没有记录，点击 + 开始吧！</p>}
              </div>
            </div>
          </div>
        )}

        {/* Gallery 内容保持不变... */}
        {activeTab === 'gallery' && (
          <div className="space-y-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-3xl font-black text-slate-800">宝宝照片墙</h3>
                <p className="text-slate-400 text-sm font-bold mt-1">记录每一个成长的精彩瞬间</p>
              </div>
              <button onClick={() => setShowPhotoForm(true)} className="bg-pink-500 text-white p-4 rounded-2xl shadow-xl shadow-pink-100 hover:bg-pink-600 transition-all"><Camera className="w-6 h-6" /></button>
            </div>
            {photos.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {photos.map(photo => (
                  <div key={photo.id} className="bg-white p-4 rounded-[2rem] shadow-sm border border-slate-100 group relative overflow-hidden">
                    <div className="aspect-[4/5] rounded-2xl overflow-hidden mb-4 relative">
                       <img src={photo.url} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" alt="Baby Moment" />
                       <div className="absolute top-4 right-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                         <button onClick={() => handleDeletePhoto(photo.id)} className="p-2 bg-white/90 backdrop-blur-md rounded-xl text-red-500 shadow-sm hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                       </div>
                    </div>
                    <div className="px-1">
                      <p className="text-xs text-slate-400 font-bold mb-2 flex items-center"><Calendar className="w-3 h-3 mr-1" />{photo.date}</p>
                      <p className="font-bold text-slate-800 text-sm leading-relaxed mb-3">{photo.description}</p>
                      <div className="flex items-center justify-between">
                         <div className="flex items-center space-x-2">
                           <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[8px] text-white font-black ${MOCK_USERS.find(u => u.id === photo.uploaderId)?.color}`}>{photo.uploaderName[0]}</div>
                           <span className="text-[10px] text-slate-400 font-bold">由 {photo.uploaderName} 发布</span>
                         </div>
                         <Heart className="w-4 h-4 text-pink-300 hover:text-pink-500 cursor-pointer transition-colors" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-96 text-slate-300">
                 <div className="p-10 bg-white rounded-full mb-6"><ImageIcon className="w-16 h-16 opacity-10" /></div>
                 <p className="font-black text-slate-400">回忆录空空如也</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-5 duration-500">
            <div className="flex items-center justify-between bg-white p-2 rounded-2xl shadow-sm border border-slate-100">
               <button onClick={() => setReportRange('daily')} className={`flex-1 py-3 rounded-xl font-black text-sm transition-all ${reportRange === 'daily' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400'}`}>日统计</button>
               <button onClick={() => setReportRange('weekly')} className={`flex-1 py-3 rounded-xl font-black text-sm transition-all ${reportRange === 'weekly' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100' : 'text-slate-400'}`}>周统计</button>
            </div>
            <div className="grid lg:grid-cols-2 gap-8">
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h4 className="font-black text-slate-800 mb-6 flex items-center"><Droplets className="w-5 h-5 mr-3 text-blue-500" />近期奶量趋势 (ml)</h4>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs><linearGradient id="colorMilk" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/><stop offset="95%" stopColor="#6366f1" stopOpacity={0}/></linearGradient></defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" /><XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} tick={{fill: '#94a3b8'}} /><YAxis axisLine={false} tickLine={false} fontSize={10} tick={{fill: '#94a3b8'}} /><Tooltip contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} /><Area type="monotone" dataKey="milk" stroke="#6366f1" fillOpacity={1} fill="url(#colorMilk)" strokeWidth={4} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h4 className="font-black text-slate-800 mb-6 flex items-center"><Clock className="w-5 h-5 mr-3 text-indigo-500" />每日睡眠时长 (小时)</h4>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" /><XAxis dataKey="name" axisLine={false} tickLine={false} fontSize={10} /><YAxis axisLine={false} tickLine={false} fontSize={10} /><Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} /><Bar dataKey="sleep" fill="#818cf8" radius={[8, 8, 0, 0]} barSize={24} /></BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              {/* 其他统计图表保持不变... */}
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-4 animate-in fade-in duration-300">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-2xl font-black text-slate-800">历史记录</h3>
               <div className="flex items-center text-xs font-bold text-slate-400 bg-white px-4 py-2 rounded-2xl border border-slate-100"><Calendar className="w-3 h-3 mr-2" />所有记录</div>
             </div>
             <div className="space-y-4">
               {logs.map((log) => (
                  <div key={log.id} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition-all group">
                    <div className="flex items-center space-x-5">
                      <div className={`p-4 rounded-2xl ${LOG_TYPE_CONFIG[log.type].color} shadow-sm`}>{LOG_TYPE_CONFIG[log.type].icon}</div>
                      <div>
                        <div className="flex items-center space-x-3">
                          <p className="font-black text-slate-800">{LOG_TYPE_CONFIG[log.type].label}</p>
                          <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold">{log.userName}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-bold mt-1">{format(new Date(log.timestamp), 'yyyy-MM-dd HH:mm', { locale: zhCN })}</p>
                        <div className="mt-2">
                           <span className="text-xs font-bold text-slate-600 bg-slate-50 px-3 py-1 rounded-xl">
                             {log.type === LogType.FEEDING && `${(log.details as any).amount}ml`}
                             {log.type === LogType.SLEEP && `${(log.details as any).startTime} - ${(log.details as any).endTime} (${(log.details as any).duration}分钟)`}
                             {log.type === LogType.DIAPER && (log.details as any).type}
                             {log.type === LogType.SOLIDS && (log.details as any).food}
                           </span>
                        </div>
                      </div>
                    </div>
                    <button onClick={() => handleDeleteLog(log.id)} className="p-3 text-slate-200 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all"><Trash2 className="w-5 h-5" /></button>
                  </div>
               ))}
               {logs.length === 0 && <div className="flex flex-col items-center justify-center h-96 text-slate-300"><div className="p-10 bg-white rounded-full mb-6"><History className="w-16 h-16 opacity-10" /></div><p className="font-black text-slate-400">暂无历史记录</p></div>}
             </div>
          </div>
        )}

        {/* AI 与 Settings 模块 */}
        {activeTab === 'ai' && (
          <div className="space-y-6 animate-in slide-in-from-right duration-500">
            <div className="bg-gradient-to-br from-indigo-600 to-indigo-900 rounded-[3rem] p-10 text-white shadow-2xl relative overflow-hidden">
               <div className="relative z-10 max-w-sm"><h2 className="text-3xl font-black mb-4 tracking-tight">AI 育儿专家</h2><p className="text-indigo-100 text-sm leading-relaxed font-bold opacity-90">基于全家共享数据，为您提供个性化建议。</p></div>
               <BrainCircuit className="absolute -bottom-10 -right-10 w-64 h-64 text-white opacity-10 rotate-12" />
            </div>
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
               <textarea value={aiQuestion} onChange={(e) => setAiQuestion(e.target.value)} className="w-full bg-slate-50 rounded-3xl p-6 text-slate-700 focus:outline-none min-h-[150px] resize-none font-bold" placeholder="咨询宝宝的作息问题..." />
               <button onClick={handleAiAsk} disabled={isAnalyzing || !aiQuestion} className="mt-6 w-full bg-indigo-600 text-white font-black py-5 rounded-[2rem] hover:bg-indigo-700 shadow-xl shadow-indigo-100 transition-all disabled:opacity-50 flex items-center justify-center">
                 {isAnalyzing ? "正在深度分析数据..." : "立即获取专业解答"}
               </button>
            </div>
            {aiResponse && (
              <div className="bg-indigo-50/50 p-10 rounded-[3rem] border border-indigo-100 animate-in fade-in zoom-in-95 duration-700">
                <div className="flex items-start space-x-5"><div className="p-4 bg-indigo-600 rounded-2xl shadow-lg"><BrainCircuit className="w-6 h-6 text-white" /></div><div><h4 className="font-black text-indigo-900 text-xl mb-6">分析报告</h4><div className="prose prose-indigo text-indigo-800 text-sm font-bold whitespace-pre-wrap">{aiResponse}</div></div></div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-6 animate-in fade-in duration-300">
             <h3 className="text-2xl font-black text-slate-800 mb-8">设置与数据</h3>
             
             <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 mb-6">
                <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest mb-6">账户信息 (本地)</h4>
                <div className="flex items-center justify-between group cursor-pointer" onClick={switchUser}>
                  <div className="flex items-center space-x-4">
                     <div className={`w-12 h-12 rounded-2xl ${currentUser.color} flex items-center justify-center text-white font-black text-xl shadow-md`}>{currentUser.name[0]}</div>
                     <div><p className="font-black text-slate-800">当前身份: {currentUser.name}</p><p className="text-xs text-slate-400 font-bold">点击快速切换成员</p></div>
                  </div>
                  <ChevronRight className="text-slate-200 group-hover:translate-x-1 transition-transform" />
                </div>
             </div>

             <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h4 className="text-xs font-black text-slate-300 uppercase tracking-widest mb-6">数据安全与隐私</h4>
                <div className="space-y-6">
                  <div className="flex items-center space-x-4">
                     <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600"><ShieldCheck className="w-5 h-5" /></div>
                     <div><p className="font-bold text-sm text-slate-800">本地存储启用</p><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">所有记录仅保存在此设备，安全可靠</p></div>
                  </div>
                  <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                     <div><p className="font-bold text-sm text-slate-800">清空历史数据</p><p className="text-[10px] text-red-400 font-bold">删除所有喂养、睡眠和照片记录</p></div>
                     <button onClick={clearAllData} className="p-3 text-red-500 hover:bg-red-50 rounded-2xl transition-all"><RotateCcw className="w-5 h-5" /></button>
                  </div>
                </div>
             </div>

             <p className="text-center text-[10px] text-slate-300 mt-12 font-black uppercase tracking-widest">SweetDreams Baby Tracker • v1.3.0</p>
          </div>
        )}
      </main>

      <nav className="md:fixed md:left-0 md:top-0 md:h-full md:w-20 fixed bottom-0 left-0 w-full bg-white/90 backdrop-blur-md border-t md:border-t-0 md:border-r border-slate-100 z-50 flex md:flex-col items-center justify-around py-4 px-2 shadow-[0_-10px_30px_rgba(0,0,0,0.02)]">
        {TABS.map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex flex-col md:w-full items-center p-3 rounded-2xl transition-all duration-300 relative ${activeTab === tab.id ? 'text-indigo-600 scale-110' : 'text-slate-300 hover:text-slate-500'}`}>
            {tab.icon}{activeTab === tab.id && <span className="absolute -bottom-1 w-1.5 h-1.5 bg-indigo-600 rounded-full md:hidden"></span>}
            <span className="text-[9px] mt-1 font-black md:hidden tracking-tighter uppercase">{tab.label}</span>
          </button>
        ))}
      </nav>

      {showLogForm && <LogForm onAdd={handleAddLog} onClose={() => setShowLogForm(false)} />}
      {showPhotoForm && <PhotoUploadForm onAdd={handleAddPhoto} onClose={() => setShowPhotoForm(false)} />}
    </div>
  );
}
