
export enum LogType {
  FEEDING = 'FEEDING',
  SLEEP = 'SLEEP',
  DIAPER = 'DIAPER',
  SOLIDS = 'SOLIDS',
  GROWTH = 'GROWTH'
}

export enum FeedingType {
  BREAST = 'BREAST',
  BOTTLE = 'BOTTLE'
}

export enum DiaperType {
  WET = '尿湿',
  DIRTY = '便便',
  BOTH = '都有',
  DRY = '干爽'
}

export interface FeedingDetails {
  type: FeedingType;
  amount?: number; // ml
  side?: '左侧' | '右侧' | '双侧';
  duration?: number; // 分钟
}

export interface SleepDetails {
  startTime: string;
  endTime?: string;
  duration?: number; // 分钟
}

export interface DiaperDetails {
  type: DiaperType;
  notes?: string;
}

export interface SolidsDetails {
  food: string;
  amount: string;
  reaction?: string;
}

export interface GrowthDetails {
  weight?: number; // kg
  height?: number; // cm
  headCircumference?: number; // cm
}

export interface LogEntry {
  id: string;
  timestamp: string;
  type: LogType;
  details: FeedingDetails | SleepDetails | DiaperDetails | SolidsDetails | GrowthDetails;
  userId?: string;
  userName?: string;
}

export interface PhotoEntry {
  id: string;
  url: string; // Base64 for local storage demo
  description: string;
  date: string;
  uploaderId: string;
  uploaderName: string;
}

export interface BabyProfile {
  name: string;
  birthday: string;
  gender: 'BOY' | 'GIRL';
}

export interface UserProfile {
  id: string;
  name: string;
  role: 'MOM' | 'DAD' | 'CAREGIVER';
  color: string;
}
