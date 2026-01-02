
import React from 'react';
import { LogType, UserProfile } from './types';
import { 
  Milk, 
  Moon, 
  Baby, 
  Utensils, 
  TrendingUp,
  History,
  LayoutDashboard,
  BrainCircuit,
  Settings,
  BarChart3,
  Users,
  Image as ImageIcon
} from 'lucide-react';

export const LOG_TYPE_CONFIG = {
  [LogType.FEEDING]: {
    label: '喂奶',
    color: 'bg-blue-100 text-blue-600',
    icon: <Milk className="w-5 h-5" />,
    borderColor: 'border-blue-200'
  },
  [LogType.SLEEP]: {
    label: '睡眠',
    color: 'bg-indigo-100 text-indigo-600',
    icon: <Moon className="w-5 h-5" />,
    borderColor: 'border-indigo-200'
  },
  [LogType.DIAPER]: {
    label: '尿布',
    color: 'bg-emerald-100 text-emerald-600',
    icon: <Baby className="w-5 h-5" />,
    borderColor: 'border-emerald-200'
  },
  [LogType.SOLIDS]: {
    label: '辅食',
    color: 'bg-orange-100 text-orange-600',
    icon: <Utensils className="w-5 h-5" />,
    borderColor: 'border-orange-200'
  },
  [LogType.GROWTH]: {
    label: '成长',
    color: 'bg-pink-100 text-pink-600',
    icon: <TrendingUp className="w-5 h-5" />,
    borderColor: 'border-pink-200'
  }
};

export const TABS = [
  { id: 'dashboard', label: '首页', icon: <LayoutDashboard className="w-6 h-6" /> },
  { id: 'reports', label: '报表', icon: <BarChart3 className="w-6 h-6" /> },
  { id: 'gallery', label: '相册', icon: <ImageIcon className="w-6 h-6" /> },
  { id: 'history', label: '记录', icon: <History className="w-6 h-6" /> },
  { id: 'ai', label: 'AI 咨询', icon: <BrainCircuit className="w-6 h-6" /> },
  { id: 'settings', label: '设置', icon: <Settings className="w-6 h-6" /> },
];

export const MOCK_USERS: UserProfile[] = [
  { id: 'u_mom', name: '妈妈', role: 'MOM', color: 'bg-pink-500' },
  { id: 'u_dad', name: '爸爸', role: 'DAD', color: 'bg-blue-500' }
];
