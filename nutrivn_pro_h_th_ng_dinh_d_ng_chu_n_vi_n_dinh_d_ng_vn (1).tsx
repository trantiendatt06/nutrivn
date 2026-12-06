import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Activity, Apple, Calculator, Check, CheckCircle2, ClipboardCopy,
  Flame, HeartPulse, LogOut, Plus, RefreshCw, Search,
  ShoppingBag, ShoppingCart, Sparkles, Trash2, User, Utensils,
  Sliders, ArrowRight, X, Cloud, CloudOff, Save, FolderOpen,
  ShieldCheck, Mail, Lock, UserCheck, AlertCircle, Baby, Filter, Lightbulb, HardDrive,
  Database, Download, Upload, FileJson, PlusCircle, Scale, RotateCcw
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  collection,
  addDoc,
  deleteDoc
} from 'firebase/firestore';

// ============================================================================
// 0. KHỞI TẠO FIREBASE AN TOÀN + HỖ TRỢ LƯU TRỮ LOCAL FALLBACK
// ============================================================================
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : null;
const app = firebaseConfig ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'nutrivn-pro-default';

const LOCAL_USERS_KEY = 'nutrivn_local_users_v1';
const LOCAL_SESSION_KEY = 'nutrivn_local_session_v1';

function getLocalUsers() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveLocalUsers(usersMap) {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(usersMap));
  } catch (e) {
    console.error('Local storage error:', e);
  }
}

function getLocalUserData(uid) {
  try {
    return JSON.parse(localStorage.getItem(`nutrivn_data_${uid}`) || 'null');
  } catch {
    return null;
  }
}

function saveLocalUserData(uid, data) {
  try {
    localStorage.setItem(`nutrivn_data_${uid}`, JSON.stringify(data));
  } catch (e) {
    console.error('Local data save error:', e);
  }
}

// ============================================================================
// 1. DỮ LIỆU CHUẨN VIỆN DINH DƯỠNG QUỐC GIA VIỆT NAM (NIN - RDA / AI)
// Đầy đủ 11 khung nhóm tuổi + Phụ nữ mang thai (3 giai đoạn) & Cho con bú
// ============================================================================
const NIN_AGE_BRACKETS = [
  { id: '1-2', label: '1 - 2 tuổi', min: 1, max: 2 },
  { id: '3-5', label: '3 - 5 tuổi', min: 3, max: 5 },
  { id: '6-7', label: '6 - 7 tuổi', min: 6, max: 7 },
  { id: '8-9', label: '8 - 9 tuổi', min: 8, max: 9 },
  { id: '10-11', label: '10 - 11 tuổi', min: 10, max: 11 },
  { id: '12-14', label: '12 - 14 tuổi (Vị thành niên sớm)', min: 12, max: 14 },
  { id: '15-18', label: '15 - 18 tuổi (Vị thành niên)', min: 15, max: 18 },
  { id: '19-29', label: '19 - 29 tuổi (Trưởng thành trẻ)', min: 19, max: 29 },
  { id: '30-49', label: '30 - 49 tuổi (Trung niên)', min: 30, max: 49 },
  { id: '50-69', label: '50 - 69 tuổi (Cao tuổi)', min: 50, max: 69 },
  { id: '70+', label: '≥ 70 tuổi (Người cao tuổi)', min: 70, max: 150 }
];

function mapAgeToNinBracket(age) {
  const numAge = Math.max(1, Math.min(120, Math.floor(Number(age) || 25)));
  const found = NIN_AGE_BRACKETS.find(b => numAge >= b.min && numAge <= b.max);
  return found || NIN_AGE_BRACKETS[7];
}

const NIN_RDA_DATA = {
  male: {
    '1-2':   { ca: 500, fe: 5.4, zn: 4.1, mg: 65, p: 460, k: 1600, na: 800, i: 90, se: 17, vitA: 350, vitD: 15, vitE: 5.0, vitK: 30, vitC: 30, vitB1: 0.5, vitB2: 0.5, vitB3: 6, vitB6: 0.5, vitB9: 150, vitB12: 0.9, fiber: 14 },
    '3-5':   { ca: 600, fe: 6.4, zn: 4.8, mg: 85, p: 500, k: 2000, na: 1000, i: 90, se: 20, vitA: 400, vitD: 15, vitE: 5.0, vitK: 40, vitC: 35, vitB1: 0.6, vitB2: 0.6, vitB3: 8, vitB6: 0.6, vitB9: 200, vitB12: 1.2, fiber: 18 },
    '6-7':   { ca: 650, fe: 7.5, zn: 5.6, mg: 110, p: 500, k: 2200, na: 1100, i: 100, se: 25, vitA: 450, vitD: 15, vitE: 5.0, vitK: 55, vitC: 45, vitB1: 0.7, vitB2: 0.7, vitB3: 9, vitB6: 0.8, vitB9: 250, vitB12: 1.5, fiber: 20 },
    '8-9':   { ca: 700, fe: 8.9, zn: 5.6, mg: 140, p: 500, k: 2400, na: 1200, i: 120, se: 30, vitA: 500, vitD: 15, vitE: 5.5, vitK: 65, vitC: 55, vitB1: 0.9, vitB2: 0.9, vitB3: 11, vitB6: 1.0, vitB9: 300, vitB12: 1.8, fiber: 23 },
    '10-11': { ca: 1000, fe: 11.4, zn: 8.6, mg: 190, p: 1250, k: 2700, na: 1300, i: 120, se: 35, vitA: 550, vitD: 15, vitE: 6.0, vitK: 85, vitC: 70, vitB1: 1.1, vitB2: 1.1, vitB3: 13, vitB6: 1.1, vitB9: 350, vitB12: 2.0, fiber: 26 },
    '12-14': { ca: 1000, fe: 15.3, zn: 11.0, mg: 270, p: 1250, k: 3000, na: 1400, i: 150, se: 45, vitA: 600, vitD: 15, vitE: 6.5, vitK: 110, vitC: 85, vitB1: 1.2, vitB2: 1.3, vitB3: 15, vitB6: 1.3, vitB9: 400, vitB12: 2.4, fiber: 31 },
    '15-18': { ca: 1000, fe: 16.5, zn: 11.5, mg: 350, p: 1250, k: 3300, na: 1500, i: 150, se: 55, vitA: 600, vitD: 15, vitE: 6.5, vitK: 140, vitC: 100, vitB1: 1.3, vitB2: 1.4, vitB3: 16, vitB6: 1.3, vitB9: 400, vitB12: 2.4, fiber: 35 },
    '19-29': { ca: 800, fe: 11.3, zn: 10.0, mg: 340, p: 700, k: 3400, na: 1500, i: 150, se: 55, vitA: 600, vitD: 15, vitE: 6.5, vitK: 150, vitC: 100, vitB1: 1.2, vitB2: 1.3, vitB3: 16, vitB6: 1.3, vitB9: 400, vitB12: 2.4, fiber: 38 },
    '30-49': { ca: 800, fe: 11.3, zn: 10.0, mg: 370, p: 700, k: 3400, na: 1500, i: 150, se: 55, vitA: 600, vitD: 15, vitE: 6.5, vitK: 150, vitC: 100, vitB1: 1.2, vitB2: 1.3, vitB3: 16, vitB6: 1.3, vitB9: 400, vitB12: 2.4, fiber: 38 },
    '50-69': { ca: 800, fe: 11.3, zn: 10.0, mg: 350, p: 700, k: 3400, na: 1300, i: 150, se: 55, vitA: 600, vitD: 15, vitE: 6.5, vitK: 150, vitC: 100, vitB1: 1.2, vitB2: 1.3, vitB3: 16, vitB6: 1.7, vitB9: 400, vitB12: 2.4, fiber: 30 },
    '70+':   { ca: 1000, fe: 11.3, zn: 10.0, mg: 320, p: 700, k: 3400, na: 1200, i: 150, se: 55, vitA: 600, vitD: 20, vitE: 6.5, vitK: 150, vitC: 100, vitB1: 1.2, vitB2: 1.3, vitB3: 16, vitB6: 1.7, vitB9: 400, vitB12: 2.4, fiber: 30 }
  },
  female: {
    '1-2':   { ca: 500, fe: 5.4, zn: 4.1, mg: 65, p: 460, k: 1600, na: 800, i: 90, se: 17, vitA: 350, vitD: 15, vitE: 5.0, vitK: 30, vitC: 30, vitB1: 0.5, vitB2: 0.5, vitB3: 6, vitB6: 0.5, vitB9: 150, vitB12: 0.9, fiber: 14 },
    '3-5':   { ca: 600, fe: 6.4, zn: 4.8, mg: 85, p: 500, k: 2000, na: 1000, i: 90, se: 20, vitA: 400, vitD: 15, vitE: 5.0, vitK: 40, vitC: 35, vitB1: 0.6, vitB2: 0.6, vitB3: 8, vitB6: 0.6, vitB9: 200, vitB12: 1.2, fiber: 18 },
    '6-7':   { ca: 650, fe: 7.5, zn: 5.6, mg: 110, p: 500, k: 2200, na: 1100, i: 100, se: 25, vitA: 450, vitD: 15, vitE: 5.0, vitK: 55, vitC: 45, vitB1: 0.7, vitB2: 0.7, vitB3: 9, vitB6: 0.8, vitB9: 250, vitB12: 1.5, fiber: 20 },
    '8-9':   { ca: 700, fe: 8.9, zn: 5.6, mg: 140, p: 500, k: 2400, na: 1200, i: 120, se: 30, vitA: 500, vitD: 15, vitE: 5.5, vitK: 65, vitC: 55, vitB1: 0.9, vitB2: 0.9, vitB3: 11, vitB6: 1.0, vitB9: 300, vitB12: 1.8, fiber: 21 },
    '10-11': { ca: 1000, fe: 11.4, zn: 7.8, mg: 190, p: 1250, k: 2500, na: 1300, i: 120, se: 35, vitA: 550, vitD: 15, vitE: 6.0, vitK: 85, vitC: 70, vitB1: 1.0, vitB2: 1.0, vitB3: 12, vitB6: 1.1, vitB9: 350, vitB12: 2.0, fiber: 23 },
    '12-14': { ca: 1000, fe: 26.8, zn: 8.9, mg: 250, p: 1250, k: 2600, na: 1400, i: 150, se: 45, vitA: 550, vitD: 15, vitE: 6.0, vitK: 110, vitC: 85, vitB1: 1.1, vitB2: 1.1, vitB3: 14, vitB6: 1.2, vitB9: 400, vitB12: 2.4, fiber: 25 },
    '15-18': { ca: 1000, fe: 26.8, zn: 8.9, mg: 290, p: 1250, k: 2600, na: 1500, i: 150, se: 55, vitA: 500, vitD: 15, vitE: 6.0, vitK: 140, vitC: 100, vitB1: 1.1, vitB2: 1.1, vitB3: 14, vitB6: 1.2, vitB9: 400, vitB12: 2.4, fiber: 25 },
    '19-29': { ca: 800, fe: 26.1, zn: 8.0, mg: 270, p: 700, k: 2600, na: 1500, i: 150, se: 55, vitA: 500, vitD: 15, vitE: 6.0, vitK: 150, vitC: 100, vitB1: 1.1, vitB2: 1.1, vitB3: 14, vitB6: 1.3, vitB9: 400, vitB12: 2.4, fiber: 25 },
    '30-49': { ca: 800, fe: 26.1, zn: 8.0, mg: 290, p: 700, k: 2600, na: 1500, i: 150, se: 55, vitA: 500, vitD: 15, vitE: 6.0, vitK: 150, vitC: 100, vitB1: 1.1, vitB2: 1.1, vitB3: 14, vitB6: 1.3, vitB9: 400, vitB12: 2.4, fiber: 25 },
    '50-69': { ca: 900, fe: 9.4, zn: 8.0, mg: 280, p: 700, k: 2600, na: 1300, i: 150, se: 55, vitA: 500, vitD: 15, vitE: 6.0, vitK: 150, vitC: 100, vitB1: 1.1, vitB2: 1.1, vitB3: 14, vitB6: 1.5, vitB9: 400, vitB12: 2.4, fiber: 21 },
    '70+':   { ca: 1000, fe: 9.4, zn: 8.0, mg: 260, p: 700, k: 2600, na: 1200, i: 150, se: 55, vitA: 500, vitD: 20, vitE: 6.0, vitK: 150, vitC: 100, vitB1: 1.1, vitB2: 1.1, vitB3: 14, vitB6: 1.5, vitB9: 400, vitB12: 2.4, fiber: 21 }
  }
};

// Danh mục Metadata 20 vi chất
const MICRONUTRIENT_META = [
  // Khoáng chất (9)
  { key: 'ca', name: 'Canxi (Ca)', unit: 'mg', category: 'mineral', desc: 'Xương, răng, co cơ & dẫn truyền thần kinh' },
  { key: 'fe', name: 'Sắt (Fe)', unit: 'mg', category: 'mineral', desc: 'Tạo hồng cầu, vận chuyển oxy' },
  { key: 'zn', name: 'Kẽm (Zn)', unit: 'mg', category: 'mineral', desc: 'Miễn dịch, tổng hợp protein & hormone' },
  { key: 'mg', name: 'Magie (Mg)', unit: 'mg', category: 'mineral', desc: 'Chuyển hóa năng lượng, thư giãn cơ bắp' },
  { key: 'p', name: 'Phốt pho (P)', unit: 'mg', category: 'mineral', desc: 'Cấu trúc xương & phân tử năng lượng ATP' },
  { key: 'k', name: 'Kali (K)', unit: 'mg', category: 'mineral', desc: 'Cân bằng điện giải, huyết áp & nhịp tim' },
  { key: 'na', name: 'Natri (Na)', unit: 'mg', category: 'mineral', desc: 'Cân bằng dịch thể & áp suất thẩm thấu' },
  { key: 'i', name: 'I-ốt (I)', unit: 'mcg', category: 'mineral', desc: 'Tổng hợp hormone tuyến giáp, chuyển hóa' },
  { key: 'se', name: 'Selen (Se)', unit: 'mcg', category: 'mineral', desc: 'Chống oxy hóa & chức năng tuyến giáp' },
  // Vitamin (11)
  { key: 'vitA', name: 'Vitamin A (RAE)', unit: 'mcg', category: 'vitamin', desc: 'Thị lực, biểu mô & miễn dịch' },
  { key: 'vitD', name: 'Vitamin D', unit: 'mcg', category: 'vitamin', desc: 'Hấp thu Canxi & sức khỏe xương khớp' },
  { key: 'vitE', name: 'Vitamin E', unit: 'mg', category: 'vitamin', desc: 'Chống oxy hóa bảo vệ màng tế bào' },
  { key: 'vitK', name: 'Vitamin K', unit: 'mcg', category: 'vitamin', desc: 'Đông máu & gắn kết Canxi vào xương' },
  { key: 'vitC', name: 'Vitamin C', unit: 'mg', category: 'vitamin', desc: 'Tổng hợp Collagen, đề kháng & hấp thu Sắt' },
  { key: 'vitB1', name: 'Vitamin B1 (Thiamin)', unit: 'mg', category: 'vitamin', desc: 'Chuyển hóa Glucid tạo năng lượng' },
  { key: 'vitB2', name: 'Vitamin B2 (Riboflavin)', unit: 'mg', category: 'vitamin', desc: 'Chuyển hóa năng lượng tế bào' },
  { key: 'vitB3', name: 'Vitamin B3 (Niacin)', unit: 'mg', category: 'vitamin', desc: 'Hô hấp tế bào & sức khỏe hệ thần kinh' },
  { key: 'vitB6', name: 'Vitamin B6', unit: 'mg', category: 'vitamin', desc: 'Chuyển hóa Acid amin & tạo chất dẫn truyền' },
  { key: 'vitB9', name: 'Vitamin B9 (Folate)', unit: 'mcg', category: 'vitamin', desc: 'Tổng hợp DNA & phân chia tế bào' },
  { key: 'vitB12', name: 'Vitamin B12', unit: 'mcg', category: 'vitamin', desc: 'Tạo máu & duy trì vỏ myelin thần kinh' }
];

// ============================================================================
// 2. CƠ SỞ DỮ LIỆU THÀNH PHẦN THỰC PHẨM VIỆT NAM (40 MÓN CHUẨN NIN / 100g ĂN ĐƯỢC)
// ============================================================================
const FOOD_DATABASE = [
  // --- NHÓM 1: NGŨ CỐC & KHOAI CỦ ---
  {
    id: 'rice_white', name: 'Cơm trắng (gạo tẻ nấu chín)', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 0.45, purchaseNote: 'Quy đổi sang gạo khô (~45g gạo = 100g cơm)',
    kcal: 130, protein: 2.7, lipid: 0.3, carb: 28.2, fiber: 0.4,
    ca: 10, fe: 0.4, zn: 0.5, mg: 12, p: 43, k: 35, na: 1, i: 1, se: 7.5,
    vitA: 0, vitD: 0, vitE: 0.04, vitK: 0, vitC: 0, vitB1: 0.02, vitB2: 0.01, vitB3: 0.4, vitB6: 0.09, vitB9: 3, vitB12: 0
  },
  {
    id: 'rice_brown', name: 'Cơm gạo lứt đỏ (nấu chín)', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 0.48, purchaseNote: 'Quy đổi sang gạo lứt khô (~48g gạo)',
    kcal: 112, protein: 2.6, lipid: 0.9, carb: 23.5, fiber: 1.8,
    ca: 10, fe: 0.5, zn: 0.6, mg: 43, p: 83, k: 79, na: 5, i: 1, se: 9.8,
    vitA: 0, vitD: 0, vitE: 0.17, vitK: 0.6, vitC: 0, vitB1: 0.1, vitB2: 0.02, vitB3: 1.5, vitB6: 0.15, vitB9: 4, vitB12: 0
  },
  {
    id: 'bun_fresh', name: 'Bún tươi', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 110, protein: 1.7, lipid: 0.2, carb: 25.4, fiber: 0.5,
    ca: 12, fe: 0.3, zn: 0.3, mg: 9, p: 32, k: 25, na: 30, i: 1, se: 4.5,
    vitA: 0, vitD: 0, vitE: 0, vitK: 0, vitC: 0, vitB1: 0.02, vitB2: 0.01, vitB3: 0.3, vitB6: 0.03, vitB9: 3, vitB12: 0
  },
  {
    id: 'pho_noodle', name: 'Bánh phở tươi', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 143, protein: 3.2, lipid: 0.4, carb: 31.8, fiber: 0.7,
    ca: 12, fe: 0.6, zn: 0.4, mg: 11, p: 36, k: 28, na: 45, i: 1, se: 5.2,
    vitA: 0, vitD: 0, vitE: 0, vitK: 0, vitC: 0, vitB1: 0.03, vitB2: 0.01, vitB3: 0.5, vitB6: 0.04, vitB9: 4, vitB12: 0
  },
  {
    id: 'oats', name: 'Yến mạch cán dẹt (khô)', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 379, protein: 13.2, lipid: 6.5, carb: 67.7, fiber: 10.1,
    ca: 52, fe: 4.3, zn: 3.6, mg: 138, p: 410, k: 362, na: 6, i: 3, se: 28.9,
    vitA: 0, vitD: 0, vitE: 0.42, vitK: 2.0, vitC: 0, vitB1: 0.46, vitB2: 0.16, vitB3: 1.1, vitB6: 0.1, vitB9: 32, vitB12: 0
  },
  {
    id: 'sweet_potato', name: 'Khoai lang ruột vàng (hấp/luộc)', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.18, purchaseNote: 'Hao hụt gọt vỏ ~15%',
    kcal: 90, protein: 2.0, lipid: 0.1, carb: 20.7, fiber: 3.3,
    ca: 38, fe: 0.7, zn: 0.3, mg: 27, p: 54, k: 475, na: 36, i: 2, se: 0.2,
    vitA: 961, vitD: 0, vitE: 0.71, vitK: 2.3, vitC: 19.6, vitB1: 0.11, vitB2: 0.11, vitB3: 1.5, vitB6: 0.29, vitB9: 6, vitB12: 0
  },
  {
    id: 'bread_whole', name: 'Bánh mì nguyên cám / đen', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 252, protein: 12.5, lipid: 3.5, carb: 43.1, fiber: 6.0,
    ca: 107, fe: 2.5, zn: 1.8, mg: 75, p: 212, k: 254, na: 450, i: 12, se: 26,
    vitA: 0, vitD: 0, vitE: 0.4, vitK: 7.8, vitC: 0, vitB1: 0.39, vitB2: 0.17, vitB3: 4.4, vitB6: 0.22, vitB9: 42, vitB12: 0
  },
  {
    id: 'corn_sweet', name: 'Ngô ngọt (bắp Mỹ luộc)', category: 'Ngũ cốc & Khoai củ', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.85, purchaseNote: 'Tính cả cùi & vỏ bắp (~45% thải bỏ)',
    kcal: 96, protein: 3.4, lipid: 1.5, carb: 21.0, fiber: 2.4,
    ca: 3, fe: 0.5, zn: 0.6, mg: 26, p: 77, k: 218, na: 1, i: 1, se: 0.2,
    vitA: 13, vitD: 0, vitE: 0.09, vitK: 0.4, vitC: 5.5, vitB1: 0.09, vitB2: 0.06, vitB3: 1.7, vitB6: 0.14, vitB9: 23, vitB12: 0
  },

  // --- NHÓM 2: THỊT & TRỨNG ---
  {
    id: 'chicken_breast', name: 'Ức gà phi lê (bỏ da, sống)', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.05, purchaseNote: 'Hao hụt rỉ dịch ~5%',
    kcal: 120, protein: 22.5, lipid: 2.6, carb: 0, fiber: 0,
    ca: 11, fe: 0.7, zn: 0.9, mg: 28, p: 213, k: 334, na: 45, i: 6, se: 22.8,
    vitA: 9, vitD: 0.1, vitE: 0.3, vitK: 0.3, vitC: 0, vitB1: 0.09, vitB2: 0.14, vitB3: 9.6, vitB6: 0.81, vitB9: 9, vitB12: 0.3
  },
  {
    id: 'chicken_thigh', name: 'Thịt đùi gà (bỏ da, bỏ xương)', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.35, purchaseNote: 'Nếu mua đùi có xương/da cần +35%',
    kcal: 144, protein: 19.7, lipid: 6.7, carb: 0, fiber: 0,
    ca: 10, fe: 1.0, zn: 1.8, mg: 23, p: 178, k: 242, na: 86, i: 7, se: 18.5,
    vitA: 16, vitD: 0.2, vitE: 0.25, vitK: 2.4, vitC: 0, vitB1: 0.08, vitB2: 0.21, vitB3: 5.8, vitB6: 0.42, vitB9: 8, vitB12: 0.44
  },
  {
    id: 'beef_tenderloin', name: 'Thịt bò thăn nội (nạc)', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.05, purchaseNote: 'Lọc gân mỡ thừa ~5%',
    kcal: 143, protein: 21.5, lipid: 6.1, carb: 0, fiber: 0,
    ca: 12, fe: 2.8, zn: 4.5, mg: 24, p: 205, k: 342, na: 55, i: 8, se: 26.4,
    vitA: 4, vitD: 0.1, vitE: 0.35, vitK: 1.1, vitC: 0, vitB1: 0.11, vitB2: 0.24, vitB3: 5.4, vitB6: 0.56, vitB9: 11, vitB12: 2.5
  },
  {
    id: 'pork_lean', name: 'Thịt heo thăn nạc (nạc thăn)', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.05, purchaseNote: 'Hao hụt sơ chế ~5%',
    kcal: 139, protein: 21.0, lipid: 5.5, carb: 0, fiber: 0,
    ca: 7, fe: 1.1, zn: 2.1, mg: 27, p: 224, k: 382, na: 52, i: 5, se: 33.2,
    vitA: 2, vitD: 0.5, vitE: 0.22, vitK: 0, vitC: 0.6, vitB1: 0.85, vitB2: 0.28, vitB3: 6.2, vitB6: 0.64, vitB9: 4, vitB12: 0.65
  },
  {
    id: 'pork_liver', name: 'Gan heo tươi (bổ sung vi chất)', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.05, purchaseNote: 'Lọc màng gân ~5%',
    kcal: 134, protein: 21.4, lipid: 3.6, carb: 2.5, fiber: 0,
    ca: 9, fe: 17.9, zn: 5.8, mg: 18, p: 288, k: 273, na: 87, i: 14, se: 52.7,
    vitA: 6500, vitD: 1.2, vitE: 0.46, vitK: 3.1, vitC: 25.3, vitB1: 0.28, vitB2: 3.0, vitB3: 15.3, vitB6: 0.69, vitB9: 212, vitB12: 26.0
  },
  {
    id: 'egg_whole', name: 'Trứng gà ta nguyên quả (bỏ vỏ)', category: 'Thịt & Trứng', groceryAisle: 'Trứng & Sữa',
    wasteFactor: 1.14, purchaseNote: 'Vỏ trứng chiếm ~12% (1 quả ~ 50g ruột)',
    kcal: 155, protein: 12.6, lipid: 10.6, carb: 1.1, fiber: 0,
    ca: 56, fe: 1.8, zn: 1.3, mg: 12, p: 198, k: 138, na: 142, i: 49, se: 30.7,
    vitA: 160, vitD: 2.0, vitE: 1.05, vitK: 0.3, vitC: 0, vitB1: 0.04, vitB2: 0.46, vitB3: 0.1, vitB6: 0.17, vitB9: 47, vitB12: 0.89
  },
  {
    id: 'egg_white', name: 'Lòng trắng trứng gà', category: 'Thịt & Trứng', groceryAisle: 'Trứng & Sữa',
    wasteFactor: 1.0, purchaseNote: 'Tách riêng lòng trắng (~33g/quả)',
    kcal: 52, protein: 10.9, lipid: 0.2, carb: 0.7, fiber: 0,
    ca: 7, fe: 0.1, zn: 0.03, mg: 11, p: 15, k: 163, na: 166, i: 3, se: 20.0,
    vitA: 0, vitD: 0, vitE: 0, vitK: 0, vitC: 0, vitB1: 0.01, vitB2: 0.44, vitB3: 0.1, vitB6: 0.01, vitB9: 4, vitB12: 0.09
  },

  // --- NHÓM 3: THỦY HẢI SẢN ---
  {
    id: 'salmon', name: 'Cá hồi phi lê (tươi)', category: 'Thủy hải sản', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.05, purchaseNote: 'Hao hụt da/xương dăm ~5%',
    kcal: 208, protein: 20.4, lipid: 13.4, carb: 0, fiber: 0,
    ca: 12, fe: 0.8, zn: 0.6, mg: 29, p: 240, k: 363, na: 59, i: 26, se: 36.5,
    vitA: 40, vitD: 11.0, vitE: 1.1, vitK: 0.5, vitC: 3.9, vitB1: 0.23, vitB2: 0.38, vitB3: 8.6, vitB6: 0.94, vitB9: 26, vitB12: 3.2
  },
  {
    id: 'basa_fish', name: 'Cá basa / cá tra phi lê', category: 'Thủy hải sản', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.0, purchaseNote: 'Phi lê sạch xương',
    kcal: 124, protein: 16.5, lipid: 6.2, carb: 0, fiber: 0,
    ca: 18, fe: 0.6, zn: 0.5, mg: 21, p: 165, k: 260, na: 65, i: 18, se: 24.0,
    vitA: 12, vitD: 1.8, vitE: 0.6, vitK: 0.2, vitC: 0, vitB1: 0.07, vitB2: 0.09, vitB3: 2.3, vitB6: 0.25, vitB9: 12, vitB12: 1.6
  },
  {
    id: 'mackerel', name: 'Cá thu tươi (cắt khúc)', category: 'Thủy hải sản', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.25, purchaseNote: 'Xương giữa & da chiếm ~20%',
    kcal: 166, protein: 19.3, lipid: 9.4, carb: 0, fiber: 0,
    ca: 15, fe: 1.4, zn: 0.8, mg: 60, p: 217, k: 314, na: 83, i: 45, se: 44.1,
    vitA: 50, vitD: 8.5, vitE: 1.5, vitK: 5.0, vitC: 0.4, vitB1: 0.18, vitB2: 0.31, vitB3: 9.1, vitB6: 0.4, vitB9: 1, vitB12: 8.7
  },
  {
    id: 'shrimp', name: 'Tôm sú / tôm thẻ tươi (bóc vỏ)', category: 'Thủy hải sản', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.65, purchaseNote: 'Đầu & vỏ tôm chiếm ~40% trọng lượng',
    kcal: 85, protein: 18.4, lipid: 0.9, carb: 0.9, fiber: 0,
    ca: 70, fe: 1.6, zn: 1.3, mg: 35, p: 214, k: 185, na: 119, i: 35, se: 39.6,
    vitA: 54, vitD: 0.1, vitE: 1.32, vitK: 0.3, vitC: 2.0, vitB1: 0.02, vitB2: 0.03, vitB3: 2.6, vitB6: 0.16, vitB9: 19, vitB12: 1.1
  },
  {
    id: 'clams', name: 'Nghêu / Ngao tươi (thịt)', category: 'Thủy hải sản', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 3.5, purchaseNote: 'Vỏ nghêu chiếm ~70% trọng lượng cả con',
    kcal: 74, protein: 12.8, lipid: 1.0, carb: 2.6, fiber: 0,
    ca: 46, fe: 14.0, zn: 1.4, mg: 18, p: 169, k: 314, na: 56, i: 65, se: 24.3,
    vitA: 90, vitD: 0.1, vitE: 0.8, vitK: 0.1, vitC: 13.0, vitB1: 0.08, vitB2: 0.21, vitB3: 1.8, vitB6: 0.06, vitB9: 16, vitB12: 49.4
  },
  {
    id: 'squid', name: 'Mực ống tươi (làm sạch)', category: 'Thủy hải sản', groceryAisle: 'Thịt & Hải sản',
    wasteFactor: 1.35, purchaseNote: 'Nội tạng & nang mực chiếm ~25%',
    kcal: 92, protein: 15.6, lipid: 1.4, carb: 3.1, fiber: 0,
    ca: 32, fe: 0.7, zn: 1.5, mg: 33, p: 221, k: 246, na: 44, i: 20, se: 44.8,
    vitA: 10, vitD: 0, vitE: 1.2, vitK: 0, vitC: 4.7, vitB1: 0.02, vitB2: 0.41, vitB3: 2.2, vitB6: 0.06, vitB9: 5, vitB12: 1.3
  },

  // --- NHÓM 4: ĐẬU & SỮA ---
  {
    id: 'tofu', name: 'Đậu hũ trắng (đậu phụ)', category: 'Đậu & Sữa', groceryAisle: 'Đậu & Đồ chay',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 76, protein: 8.1, lipid: 4.8, carb: 1.9, fiber: 0.3,
    ca: 350, fe: 5.4, zn: 0.8, mg: 30, p: 97, k: 121, na: 7, i: 2, se: 8.9,
    vitA: 4, vitD: 0, vitE: 0.01, vitK: 2.4, vitC: 0.1, vitB1: 0.08, vitB2: 0.05, vitB3: 0.2, vitB6: 0.05, vitB9: 15, vitB12: 0
  },
  {
    id: 'soy_milk', name: 'Sữa đậu nành không đường', category: 'Đậu & Sữa', groceryAisle: 'Trứng & Sữa',
    wasteFactor: 1.0, purchaseNote: '100ml ~ 100g',
    kcal: 33, protein: 2.9, lipid: 1.6, carb: 1.8, fiber: 0.4,
    ca: 25, fe: 0.6, zn: 0.2, mg: 15, p: 42, k: 118, na: 32, i: 2, se: 2.0,
    vitA: 0, vitD: 0, vitE: 0.11, vitK: 3.0, vitC: 0, vitB1: 0.04, vitB2: 0.07, vitB3: 0.2, vitB6: 0.04, vitB9: 18, vitB12: 0
  },
  {
    id: 'fresh_milk', name: 'Sữa tươi tiệt trùng không đường', category: 'Đậu & Sữa', groceryAisle: 'Trứng & Sữa',
    wasteFactor: 1.0, purchaseNote: '100ml ~ 103g',
    kcal: 61, protein: 3.2, lipid: 3.3, carb: 4.8, fiber: 0,
    ca: 113, fe: 0.03, zn: 0.4, mg: 10, p: 84, k: 132, na: 43, i: 28, se: 3.7,
    vitA: 46, vitD: 1.3, vitE: 0.07, vitK: 0.3, vitC: 0, vitB1: 0.05, vitB2: 0.17, vitB3: 0.1, vitB6: 0.04, vitB9: 5, vitB12: 0.45
  },
  {
    id: 'greek_yogurt', name: 'Sữa chua Hy Lạp / Sữa chua không đường', category: 'Đậu & Sữa', groceryAisle: 'Trứng & Sữa',
    wasteFactor: 1.0, purchaseNote: '1 hộp thường 100g',
    kcal: 59, protein: 10.2, lipid: 0.4, carb: 3.6, fiber: 0,
    ca: 110, fe: 0.07, zn: 0.5, mg: 11, p: 135, k: 141, na: 36, i: 32, se: 9.7,
    vitA: 1, vitD: 0, vitE: 0.01, vitK: 0, vitC: 0, vitB1: 0.02, vitB2: 0.28, vitB3: 0.2, vitB6: 0.06, vitB9: 7, vitB12: 0.75
  },
  {
    id: 'edamame', name: 'Đậu nành Nhật (Edamame luộc)', category: 'Đậu & Sữa', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.8, purchaseNote: 'Vỏ quả chiếm ~45%',
    kcal: 121, protein: 11.9, lipid: 5.2, carb: 8.9, fiber: 5.2,
    ca: 63, fe: 2.3, zn: 1.4, mg: 64, p: 169, k: 436, na: 6, i: 3, se: 0.8,
    vitA: 15, vitD: 0, vitE: 0.68, vitK: 26.7, vitC: 6.1, vitB1: 0.2, vitB2: 0.16, vitB3: 0.9, vitB6: 0.1, vitB9: 311, vitB12: 0
  },

  // --- NHÓM 5: RAU CỦ & TRÁI CÂY ---
  {
    id: 'broccoli', name: 'Bông cải xanh (Súp lơ xanh)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.35, purchaseNote: 'Cuống già & lá chiếm ~25%',
    kcal: 34, protein: 2.8, lipid: 0.4, carb: 6.6, fiber: 2.6,
    ca: 47, fe: 0.7, zn: 0.4, mg: 21, p: 66, k: 316, na: 33, i: 2, se: 2.5,
    vitA: 31, vitD: 0, vitE: 0.78, vitK: 101.6, vitC: 89.2, vitB1: 0.07, vitB2: 0.12, vitB3: 0.6, vitB6: 0.18, vitB9: 63, vitB12: 0
  },
  {
    id: 'spinach_leaf', name: 'Cải bó xôi (Rau chân vịt)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.25, purchaseNote: 'Cắt gốc rễ ~20%',
    kcal: 23, protein: 2.9, lipid: 0.4, carb: 3.6, fiber: 2.2,
    ca: 99, fe: 2.7, zn: 0.5, mg: 79, p: 49, k: 558, na: 79, i: 3, se: 1.0,
    vitA: 469, vitD: 0, vitE: 2.03, vitK: 482.9, vitC: 28.1, vitB1: 0.08, vitB2: 0.19, vitB3: 0.7, vitB6: 0.2, vitB9: 194, vitB12: 0
  },
  {
    id: 'bok_choy', name: 'Rau cải thìa (cải chíp)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.15, purchaseNote: 'Gốc & lá già ~13%',
    kcal: 13, protein: 1.5, lipid: 0.2, carb: 2.2, fiber: 1.0,
    ca: 105, fe: 0.8, zn: 0.2, mg: 19, p: 37, k: 252, na: 65, i: 2, se: 0.5,
    vitA: 223, vitD: 0, vitE: 0.09, vitK: 45.5, vitC: 45.0, vitB1: 0.04, vitB2: 0.07, vitB3: 0.5, vitB6: 0.19, vitB9: 66, vitB12: 0
  },
  {
    id: 'water_spinach', name: 'Rau muống (ngọn & lá non)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.4, purchaseNote: 'Nhặt bỏ gốc già ~30%',
    kcal: 19, protein: 2.6, lipid: 0.2, carb: 3.1, fiber: 2.1,
    ca: 77, fe: 1.7, zn: 0.2, mg: 71, p: 39, k: 312, na: 113, i: 2, se: 0.9,
    vitA: 315, vitD: 0, vitE: 0.8, vitK: 120.0, vitC: 55.0, vitB1: 0.03, vitB2: 0.1, vitB3: 0.9, vitB6: 0.1, vitB9: 57, vitB12: 0
  },
  {
    id: 'pumpkin', name: 'Bí đỏ (Bí ngô chín)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.3, purchaseNote: 'Vỏ & hạt chiếm ~23%',
    kcal: 26, protein: 1.0, lipid: 0.1, carb: 6.5, fiber: 0.5,
    ca: 21, fe: 0.8, zn: 0.3, mg: 12, p: 44, k: 340, na: 1, i: 1, se: 0.3,
    vitA: 426, vitD: 0, vitE: 1.06, vitK: 1.1, vitC: 9.0, vitB1: 0.05, vitB2: 0.11, vitB3: 0.6, vitB6: 0.06, vitB9: 16, vitB12: 0
  },
  {
    id: 'tomato', name: 'Cà chua chín đỏ', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.05, purchaseNote: 'Cuống ~5%',
    kcal: 18, protein: 0.9, lipid: 0.2, carb: 3.9, fiber: 1.2,
    ca: 10, fe: 0.3, zn: 0.2, mg: 11, p: 24, k: 237, na: 5, i: 1, se: 0,
    vitA: 42, vitD: 0, vitE: 0.54, vitK: 7.9, vitC: 13.7, vitB1: 0.04, vitB2: 0.02, vitB3: 0.6, vitB6: 0.08, vitB9: 15, vitB12: 0
  },
  {
    id: 'carrot', name: 'Cà rốt củ đỏ', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.15, purchaseNote: 'Nạo vỏ & cắt đầu ~13%',
    kcal: 41, protein: 0.9, lipid: 0.2, carb: 9.6, fiber: 2.8,
    ca: 33, fe: 0.3, zn: 0.2, mg: 12, p: 35, k: 320, na: 69, i: 2, se: 0.1,
    vitA: 835, vitD: 0, vitE: 0.66, vitK: 13.2, vitC: 5.9, vitB1: 0.07, vitB2: 0.06, vitB3: 1.0, vitB6: 0.14, vitB9: 19, vitB12: 0
  },
  {
    id: 'bell_pepper_red', name: 'Ớt chuông đỏ', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.22, purchaseNote: 'Bỏ hạt & cuống ~18%',
    kcal: 31, protein: 1.0, lipid: 0.3, carb: 6.0, fiber: 2.1,
    ca: 7, fe: 0.4, zn: 0.3, mg: 12, p: 26, k: 211, na: 4, i: 1, se: 0.1,
    vitA: 157, vitD: 0, vitE: 1.58, vitK: 4.9, vitC: 127.7, vitB1: 0.05, vitB2: 0.09, vitB3: 1.0, vitB6: 0.29, vitB9: 46, vitB12: 0
  },
  {
    id: 'banana', name: 'Chuối tiêu chín (bỏ vỏ)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.45, purchaseNote: 'Vỏ chuối chiếm ~32% trọng lượng',
    kcal: 89, protein: 1.1, lipid: 0.3, carb: 22.8, fiber: 2.6,
    ca: 5, fe: 0.3, zn: 0.2, mg: 27, p: 22, k: 358, na: 1, i: 3, se: 1.0,
    vitA: 3, vitD: 0, vitE: 0.1, vitK: 0.5, vitC: 8.7, vitB1: 0.03, vitB2: 0.07, vitB3: 0.7, vitB6: 0.37, vitB9: 20, vitB12: 0
  },
  {
    id: 'orange', name: 'Cam sành / Cam vàng (bỏ vỏ)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.38, purchaseNote: 'Vỏ & hạt chiếm ~28%',
    kcal: 47, protein: 0.9, lipid: 0.1, carb: 11.8, fiber: 2.4,
    ca: 40, fe: 0.1, zn: 0.1, mg: 10, p: 14, k: 181, na: 0, i: 1, se: 0.5,
    vitA: 11, vitD: 0, vitE: 0.18, vitK: 0, vitC: 53.2, vitB1: 0.09, vitB2: 0.04, vitB3: 0.3, vitB6: 0.06, vitB9: 30, vitB12: 0
  },
  {
    id: 'guava', name: 'Ổi chín (bỏ hạt)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.15, purchaseNote: 'Bỏ cuống & lõi hạt ~13%',
    kcal: 68, protein: 2.6, lipid: 1.0, carb: 14.3, fiber: 5.4,
    ca: 18, fe: 0.3, zn: 0.2, mg: 22, p: 40, k: 417, na: 2, i: 1, se: 0.6,
    vitA: 31, vitD: 0, vitE: 0.73, vitK: 2.6, vitC: 228.3, vitB1: 0.07, vitB2: 0.04, vitB3: 1.1, vitB6: 0.11, vitB9: 49, vitB12: 0
  },
  {
    id: 'avocado', name: 'Quả bơ sáp (phần thịt quả)', category: 'Rau củ & Trái cây', groceryAisle: 'Rau củ quả',
    wasteFactor: 1.5, purchaseNote: 'Hạt & vỏ bơ chiếm ~33%',
    kcal: 160, protein: 2.0, lipid: 14.7, carb: 8.5, fiber: 6.7,
    ca: 12, fe: 0.6, zn: 0.6, mg: 29, p: 52, k: 485, na: 7, i: 2, se: 0.4,
    vitA: 7, vitD: 0, vitE: 2.07, vitK: 21.0, vitC: 10.0, vitB1: 0.07, vitB2: 0.13, vitB3: 1.7, vitB6: 0.26, vitB9: 81, vitB12: 0
  },

  // --- NHÓM 6: DẦU MỠ, HẠT & GIA VỊ ---
  {
    id: 'olive_oil', name: 'Dầu ô liu nguyên chất (Extra Virgin)', category: 'Dầu mỡ & Hạt', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: '1 thìa canh ~ 14g',
    kcal: 884, protein: 0, lipid: 100.0, carb: 0, fiber: 0,
    ca: 1, fe: 0.6, zn: 0, mg: 0, p: 0, k: 1, na: 2, i: 0, se: 0,
    vitA: 0, vitD: 0, vitE: 14.35, vitK: 60.2, vitC: 0, vitB1: 0, vitB2: 0, vitB3: 0, vitB6: 0, vitB9: 0, vitB12: 0
  },
  {
    id: 'lard_pork', name: 'Mỡ heo nước (Mỡ lợn tinh luyện)', category: 'Dầu mỡ & Hạt', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: '1 thìa canh ~ 13g',
    kcal: 902, protein: 0, lipid: 100.0, carb: 0, fiber: 0,
    ca: 0, fe: 0, zn: 0.1, mg: 0, p: 0, k: 0, na: 0, i: 0, se: 0.2,
    vitA: 0, vitD: 2.5, vitE: 0.6, vitK: 0, vitC: 0, vitB1: 0, vitB2: 0, vitB3: 0, vitB6: 0, vitB9: 0, vitB12: 0
  },
  {
    id: 'chia_seeds', name: 'Hạt chia khô', category: 'Dầu mỡ & Hạt', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: '1 thìa canh ~ 12g',
    kcal: 486, protein: 16.5, lipid: 30.7, carb: 42.1, fiber: 34.4,
    ca: 631, fe: 7.7, zn: 4.6, mg: 335, p: 860, k: 407, na: 16, i: 2, se: 55.2,
    vitA: 5, vitD: 0, vitE: 0.5, vitK: 0, vitC: 1.6, vitB1: 0.62, vitB2: 0.17, vitB3: 8.8, vitB6: 0.1, vitB9: 49, vitB12: 0
  },
  {
    id: 'cashew_nuts', name: 'Hạt điều rang không muối', category: 'Dầu mỡ & Hạt', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 553, protein: 18.2, lipid: 43.8, carb: 30.2, fiber: 3.3,
    ca: 37, fe: 6.7, zn: 5.8, mg: 292, p: 593, k: 660, na: 12, i: 2, se: 19.9,
    vitA: 0, vitD: 0, vitE: 0.9, vitK: 34.1, vitC: 0.5, vitB1: 0.42, vitB2: 0.06, vitB3: 1.1, vitB6: 0.42, vitB9: 25, vitB12: 0
  },
  {
    id: 'peanuts', name: 'Lạc nhân (Đậu phộng rang)', category: 'Dầu mỡ & Hạt', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Dùng trực tiếp',
    kcal: 567, protein: 25.8, lipid: 49.2, carb: 16.1, fiber: 8.5,
    ca: 92, fe: 4.6, zn: 3.3, mg: 168, p: 376, k: 705, na: 18, i: 2, se: 7.2,
    vitA: 0, vitD: 0, vitE: 8.33, vitK: 0, vitC: 0, vitB1: 0.64, vitB2: 0.14, vitB3: 12.1, vitB6: 0.35, vitB9: 240, vitB12: 0
  },
  {
    id: 'iodized_salt', name: 'Muối I-ốt tinh (gia vị nêm)', category: 'Dầu mỡ & Hạt', groceryAisle: 'Ngũ cốc & Đồ khô',
    wasteFactor: 1.0, purchaseNote: 'Chuẩn NIN: 20-40mcg I-ốt / 1g muối',
    kcal: 0, protein: 0, lipid: 0, carb: 0, fiber: 0,
    ca: 24, fe: 0.3, zn: 0.1, mg: 1, p: 0, k: 8, na: 38758, i: 3000, se: 0.1,
    vitA: 0, vitD: 0, vitE: 0, vitK: 0, vitC: 0, vitB1: 0, vitB2: 0, vitB3: 0, vitB6: 0, vitB9: 0, vitB12: 0
  }
];

const MEAL_SLOTS = [
  { id: 'breakfast', name: 'Bữa sáng', time: '06:30 - 08:00', icon: '🌅' },
  { id: 'morning_snack', name: 'Bữa phụ sáng', time: '09:30 - 10:30', icon: '🍎' },
  { id: 'lunch', name: 'Bữa trưa', time: '11:30 - 13:00', icon: '☀️' },
  { id: 'afternoon_snack', name: 'Bữa phụ chiều', time: '15:30 - 17:00', icon: '⚡' },
  { id: 'dinner', name: 'Bữa tối', time: '18:30 - 20:00', icon: '🌙' }
];

const SAMPLE_MEAL_PLAN = {
  breakfast: [
    { uid: 's1', foodId: 'oats', grams: 60 },
    { uid: 's2', foodId: 'fresh_milk', grams: 250 },
    { uid: 's3', foodId: 'egg_whole', grams: 100 },
    { uid: 's4', foodId: 'chia_seeds', grams: 10 }
  ],
  morning_snack: [
    { uid: 's5', foodId: 'banana', grams: 120 },
    { uid: 's6', foodId: 'greek_yogurt', grams: 100 }
  ],
  lunch: [
    { uid: 's7', foodId: 'rice_brown', grams: 200 },
    { uid: 's8', foodId: 'chicken_breast', grams: 160 },
    { uid: 's9', foodId: 'broccoli', grams: 150 },
    { uid: 's10', foodId: 'olive_oil', grams: 10 },
    { uid: 's11', foodId: 'iodized_salt', grams: 1.5 }
  ],
  afternoon_snack: [
    { uid: 's12', foodId: 'sweet_potato', grams: 150 },
    { uid: 's13', foodId: 'guava', grams: 100 }
  ],
  dinner: [
    { uid: 's14', foodId: 'rice_white', grams: 180 },
    { uid: 's15', foodId: 'salmon', grams: 140 },
    { uid: 's16', foodId: 'spinach_leaf', grams: 150 },
    { uid: 's17', foodId: 'tofu', grams: 100 },
    { uid: 's18', foodId: 'iodized_salt', grams: 1.5 }
  ]
};

const DEFAULT_PROFILE = {
  gender: 'male',
  age: 26,
  maternityStatus: 'none', // 'none' | 'preg_1' | 'preg_2' | 'preg_3' | 'lactating'
  weight: 68,
  height: 173,
  palMode: '1.76', // '1.55' | '1.76' | '2.10' | 'custom'
  customPal: 1.65,
  goal: 'maintain', // 'cut' | 'maintain' | 'bulk' | 'custom_kcal'
  customKcal: 2300,
  proteinPerKg: 1.8,
  lipidPerKg: 0.9
};

// ============================================================================
// COMPONENT MÀN HÌNH ĐĂNG NHẬP / WELCOME (AUTH SCREEN - HỖ TRỢ CLOUD + LOCAL)
// ============================================================================
function AuthWelcomeScreen({ onGuestLogin, onLocalAuthSuccess }) {
  const [authMode, setAuthMode] = useState('register'); // Mặc định mở tab Đăng ký để user dễ tạo tài khoản ngay
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const createOrLoginLocalAccount = (cleanEmail, rawPassword, nameInput, isRegisterMode) => {
    const users = getLocalUsers();
    const existing = users[cleanEmail];

    if (isRegisterMode) {
      if (existing) {
        throw new Error('Email này đã tồn tại. Vui lòng chuyển sang tab Đăng nhập!');
      }
      const newUserObj = {
        uid: `local_${cleanEmail.replace(/[^a-zA-Z0-9]/g, '_')}`,
        email: cleanEmail,
        displayName: nameInput.trim() || cleanEmail.split('@')[0],
        password: rawPassword,
        isLocal: true,
        isAnonymous: false,
        createdAt: Date.now()
      };
      users[cleanEmail] = newUserObj;
      saveLocalUsers(users);
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(newUserObj));
      onLocalAuthSuccess(newUserObj);
    } else {
      if (!existing || existing.password !== rawPassword) {
        throw new Error('Email hoặc mật khẩu chưa đúng (hoặc tài khoản chưa được tạo).');
      }
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(existing));
      onLocalAuthSuccess(existing);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }

    setLoading(true);
    try {
      // Ưu tiên thử Firebase Auth nếu có
      if (auth) {
        try {
          if (authMode === 'register') {
            const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
            if (displayName.trim()) {
              await updateProfile(cred.user, { displayName: displayName.trim() });
            }
            return;
          } else {
            await signInWithEmailAndPassword(auth, cleanEmail, password);
            return;
          }
        } catch (fbErr) {
          const code = fbErr?.code || '';
          // Nếu lỗi do user nhập sai mật khẩu / email đã tồn tại trên Firebase thật -> báo lỗi trực tiếp
          if (code.includes('email-already-in-use')) {
            setErrorMsg('Email này đã được đăng ký. Hãy chuyển sang Đăng nhập!');
            return;
          }
          if (code.includes('wrong-password') || code.includes('invalid-credential')) {
            // Kiểm tra xem có phải tài khoản local không trước khi báo lỗi
            const localUsers = getLocalUsers();
            if (localUsers[cleanEmail]) {
              createOrLoginLocalAccount(cleanEmail, password, displayName, false);
              return;
            }
            setErrorMsg('Email hoặc mật khẩu không chính xác.');
            return;
          }
          // Nếu lỗi do Firebase chưa bật Email/Password provider (operation-not-allowed / configuration-not-found / api-key...)
          // -> Tự động chuyển sang tạo/đăng nhập Tài khoản Cục bộ (Local Account) mượt mà!
          createOrLoginLocalAccount(cleanEmail, password, displayName, authMode === 'register');
          return;
        }
      }

      // Nếu không có Firebase -> Dùng thẳng Local Account
      createOrLoginLocalAccount(cleanEmail, password, displayName, authMode === 'register');
    } catch (err) {
      setErrorMsg(err.message || 'Không thể xử lý yêu cầu.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    if (!auth) {
      setErrorMsg('Đăng nhập Google cần cấu hình Firebase riêng. Bạn hãy tạo tài khoản bằng Email ở ngay bên dưới nhé!');
      return;
    }
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setErrorMsg('Trình duyệt chặn cửa sổ Google hoặc dự án chưa bật Google Auth. Bạn có thể tạo tài khoản bằng Email ở form bên dưới!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-950 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-5xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Cột trái: Giới thiệu NutriVN Pro */}
        <div className="lg:col-span-6 bg-gradient-to-br from-emerald-700 via-teal-800 to-slate-900 p-8 sm:p-10 text-white flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20">
                <HeartPulse className="w-7 h-7 text-emerald-300" />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">
                  NutriVN <span className="text-emerald-300">Pro</span>
                </h1>
                <p className="text-xs text-emerald-200">Chuẩn Viện Dinh Dưỡng Quốc Gia Việt Nam (NIN)</p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h2 className="text-2xl sm:text-3xl font-bold leading-snug">
                Quản lý Dinh dưỡng Lâm sàng & 20 Vi chất Thiết yếu
              </h2>
              <p className="text-sm text-emerald-100/85 leading-relaxed">
                Tính toán chính xác nhu cầu khuyến nghị (RDA/AI) theo từng độ tuổi người Việt từ 1 đến 100 tuổi, xây dựng thực đơn cân bằng và lưu trữ danh sách đi chợ thông minh.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              {[
                'Ánh xạ tự động 11 khung nhóm tuổi NIN & chế độ Thai sản',
                'Theo dõi thời gian thực 9 Khoáng chất & 11 Vitamin',
                'Tự động lưu hồ sơ, nhiều mẫu thực đơn & danh sách đi chợ'
              ].map((feat, i) => (
                <div key={i} className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-50">
                  <div className="w-5 h-5 rounded-full bg-emerald-400/20 flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-300" />
                  </div>
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-white/15 text-xs text-emerald-200/80 flex items-center justify-between">
            <span>Dữ liệu thành phần thực phẩm Việt Nam</span>
            <span className="font-semibold text-white">Hybrid Sync v2.1</span>
          </div>
        </div>

        {/* Cột phải: Form Đăng nhập / Đăng ký / Guest Mode */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto space-y-5">
            {/* Tab chuyển đổi Đăng ký / Đăng nhập rõ ràng */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => { setAuthMode('register'); setErrorMsg(''); }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'register' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tạo tài khoản mới
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode('login'); setErrorMsg(''); }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Đăng nhập
              </button>
            </div>

            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {authMode === 'register' ? 'Đăng ký tài khoản NutriVN Pro' : 'Chào mừng bạn quay lại'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Lưu giữ vĩnh viễn thông số nhân trắc, thực đơn đã thiết kế và danh sách đi chợ của riêng bạn.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Form Email / Mật khẩu */}
            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Họ và tên hiển thị</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="VD: Minh Anh"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Địa chỉ Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="ban@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu (tối thiểu 6 ký tự)</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
              >
                {loading ? 'Đang xử lý...' : authMode === 'register' ? 'Tạo tài khoản & Bắt đầu' : 'Đăng nhập ngay'}
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full"></div>
              <span className="bg-white px-3 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Hoặc lựa chọn khác
              </span>
              <div className="border-t border-slate-200 w-full"></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Nút Google Login */}
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.05 21.2 7.24 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.02 14.03c-.25-.74-.39-1.54-.39-2.36 0-.82.14-1.62.39-2.36V6.17H1.01C.37 7.45 0 8.89 0 10.42s.37 2.97 1.01 4.25l4.01-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.79 0 3.41.62 4.68 1.82l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.83l4.01 3.14c.98-2.95 3.73-5.22 6.98-5.22Z" />
                </svg>
                <span>Google</span>
              </button>

              {/* Nút Chế độ Khách dùng thử (Guest Mode) */}
              <button
                type="button"
                disabled={loading}
                onClick={onGuestLogin}
                className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-teal-600 shrink-0" />
                <span>Dùng thử (Khách)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// COMPONENT CHÍNH: NutriVN Pro
// ============================================================================
export default function App() {
  // --------------------------------------------------------------------------
  // STATE XÁC THỰC & ĐỒNG BỘ (CLOUD + LOCAL)
  // --------------------------------------------------------------------------
  const [user, setUser] = useState(null);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [showAuthScreen, setShowAuthScreen] = useState(true);
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'synced' | 'local' | 'error'
  const isRemoteUpdateRef = useRef(false);

  // Navigation Tab
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'planner' | 'database' | 'grocery' | 'data'

  // 1. Hồ sơ người dùng
  const [profile, setProfile] = useState(DEFAULT_PROFILE);

  // 2. Dữ liệu Meal Plan hiện tại & Danh sách thực đơn đã lưu
  const [mealPlan, setMealPlan] = useState(SAMPLE_MEAL_PLAN);
  const [savedMealPlans, setSavedMealPlans] = useState([]);
  const [savePlanModalOpen, setSavePlanModalOpen] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState('');

  // Dữ liệu mở rộng cho Trang Quản lý Data (Món ăn tự tạo & Nhật ký cân nặng)
  const [customFoods, setCustomFoods] = useState([]);
  const [weightLogs, setWeightLogs] = useState([]);
  const [newCustomFood, setNewCustomFood] = useState({
    name: '', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
    kcal: 150, protein: 20, lipid: 5, carb: 5, fiber: 1,
    ca: 20, fe: 1.5, zn: 1.2, mg: 25, p: 150, k: 250, na: 60, i: 10, se: 15,
    vitA: 20, vitD: 0, vitE: 0.5, vitK: 5, vitC: 5, vitB1: 0.1, vitB2: 0.1, vitB3: 2, vitB6: 0.2, vitB9: 15, vitB12: 0.5
  });
  const [importStatusMsg, setImportStatusMsg] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Hợp nhất cơ sở dữ liệu thực phẩm chuẩn NIN + thực phẩm người dùng tự thêm
  const allFoods = useMemo(() => [...FOOD_DATABASE, ...customFoods], [customFoods]);

  // Bộ lọc vi chất & Modal gợi ý thực phẩm bổ sung
  const [microFilter, setMicroFilter] = useState('all'); // 'all' | 'low' | 'optimal' | 'high'
  const [boostMicroKey, setBoostMicroKey] = useState(null);

  // Modal chọn món ăn cho bữa ăn cụ thể
  const [addFoodModal, setAddFoodModal] = useState({ open: false, mealSlot: 'breakfast' });
  const [modalSearch, setModalSearch] = useState('');
  const [modalCategory, setModalCategory] = useState('Tất cả');
  const [selectedFoodToAdd, setSelectedFoodToAdd] = useState(null);
  const [gramsToAdd, setGramsToAdd] = useState(100);

  // 3. Tra cứu thực phẩm (Tab Database)
  const [dbSearch, setDbSearch] = useState('');
  const [dbCategory, setDbCategory] = useState('Tất cả');
  const [inspectFood, setInspectFood] = useState(FOOD_DATABASE[0]);
  const [quickAddMealSlot, setQuickAddMealSlot] = useState('lunch');
  const [quickAddGrams, setQuickAddGrams] = useState(100);

  // 4. Danh sách đi chợ (Tab Grocery)
  const [groceryDays, setGroceryDays] = useState(1);
  const [checkedGroceryIds, setCheckedGroceryIds] = useState({});
  const [copiedToast, setCopiedToast] = useState(false);

  // --------------------------------------------------------------------------
  // EFFECT 1: KHỞI TẠO AUTH & KIỂM TRA PHIÊN LOCAL HOẶC FIREBASE
  // --------------------------------------------------------------------------
  useEffect(() => {
    // 1. Kiểm tra xem có phiên đăng nhập Local nào đang lưu không
    try {
      const savedLocalSession = localStorage.getItem(LOCAL_SESSION_KEY);
      if (savedLocalSession) {
        const parsedUser = JSON.parse(savedLocalSession);
        if (parsedUser && parsedUser.uid) {
          setUser(parsedUser);
          setShowAuthScreen(false);
          setAuthInitialized(true);
          return;
        }
      }
    } catch (e) {
      console.error('Local session restore error:', e);
    }

    if (!auth) {
      setAuthInitialized(true);
      return;
    }

    const initCustomAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        }
      } catch (err) {
        console.error('Custom token auth error:', err);
      }
    };
    initCustomAuth();

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setShowAuthScreen(false);
      }
      setAuthInitialized(true);
    });

    return () => unsubscribe();
  }, []);

  // --------------------------------------------------------------------------
  // EFFECT 2: TẢI DỮ LIỆU TỪ LOCAL STORAGE HOẶC FIRESTORE THEO USER ID
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user) return;

    // Nếu là tài khoản Local (tạo bằng Email/Mật khẩu khi không có Firebase Auth)
    if (user.isLocal || !db) {
      isRemoteUpdateRef.current = true;
      const localData = getLocalUserData(user.uid);
      if (localData) {
        if (localData.profile) setProfile(prev => ({ ...prev, ...localData.profile }));
        if (localData.mealPlan) setMealPlan(localData.mealPlan);
        if (localData.checkedGroceryIds) setCheckedGroceryIds(localData.checkedGroceryIds);
        if (localData.savedMealPlans) setSavedMealPlans(localData.savedMealPlans);
        if (localData.customFoods) setCustomFoods(localData.customFoods);
        if (localData.weightLogs) setWeightLogs(localData.weightLogs);
      } else {
        setProfile(DEFAULT_PROFILE);
        setMealPlan(SAMPLE_MEAL_PLAN);
        setCheckedGroceryIds({});
        setSavedMealPlans([]);
        setCustomFoods([]);
        setWeightLogs([]);
      }
      setSyncStatus('local');
      setTimeout(() => { isRemoteUpdateRef.current = false; }, 100);
      return;
    }

    // Nếu là tài khoản Firebase Cloud
    const userStateDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'nutrivn_state', 'main');
    const unsubMain = onSnapshot(
      userStateDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          isRemoteUpdateRef.current = true;
          if (data.profile) setProfile(prev => ({ ...prev, ...data.profile }));
          if (data.mealPlan) setMealPlan(data.mealPlan);
          if (data.checkedGroceryIds) setCheckedGroceryIds(data.checkedGroceryIds);
          if (data.customFoods) setCustomFoods(data.customFoods);
          if (data.weightLogs) setWeightLogs(data.weightLogs);
          setSyncStatus('synced');
          setTimeout(() => { isRemoteUpdateRef.current = false; }, 100);
        } else {
          setSyncStatus('synced');
        }
      },
      (err) => {
        console.error('Firestore main sync error:', err);
        setSyncStatus('error');
      }
    );

    const savedPlansColRef = collection(db, 'artifacts', appId, 'users', user.uid, 'saved_meal_plans');
    const unsubPlans = onSnapshot(
      savedPlansColRef,
      (snapshot) => {
        const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setSavedMealPlans(list);
      },
      (err) => {
        console.error('Firestore saved plans error:', err);
      }
    );

    return () => {
      unsubMain();
      unsubPlans();
    };
  }, [user]);

  // --------------------------------------------------------------------------
  // EFFECT 3: TỰ ĐỘNG LƯU KHI THAY ĐỔI PROFILE / MEALPLAN / GROCERY CHECKS / DATA
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user || isRemoteUpdateRef.current) return;

    // Lưu vào Local Storage nếu là tài khoản Local hoặc khi Firebase chưa bật
    if (user.isLocal || !db) {
      saveLocalUserData(user.uid, {
        profile,
        mealPlan,
        checkedGroceryIds,
        savedMealPlans,
        customFoods,
        weightLogs,
        updatedAt: Date.now()
      });
      setSyncStatus('local');
      return;
    }

    // Lưu lên Firebase Firestore nếu là tài khoản Cloud
    setSyncStatus('syncing');
    const timer = setTimeout(async () => {
      try {
        const userStateDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'nutrivn_state', 'main');
        await setDoc(
          userStateDocRef,
          {
            profile,
            mealPlan,
            checkedGroceryIds,
            customFoods,
            weightLogs,
            updatedAt: Date.now()
          },
          { merge: true }
        );
        setSyncStatus('synced');
      } catch (err) {
        console.error('Auto-save error:', err);
        // Backup vào localStorage nếu mất mạng
        saveLocalUserData(user.uid, { profile, mealPlan, checkedGroceryIds, savedMealPlans, customFoods, weightLogs });
        setSyncStatus('error');
      }
    }, 700);

    return () => clearTimeout(timer);
  }, [profile, mealPlan, checkedGroceryIds, savedMealPlans, customFoods, weightLogs, user]);

  // Handlers Auth
  const handleLocalAuthSuccess = (localUserObj) => {
    setUser(localUserObj);
    setShowAuthScreen(false);
  };

  const handleGuestMode = async () => {
    if (!auth) {
      const guestLocal = {
        uid: 'local_guest_default',
        displayName: 'Khách dùng thử (Guest)',
        isLocal: true,
        isAnonymous: true
      };
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(guestLocal));
      setUser(guestLocal);
      setShowAuthScreen(false);
      return;
    }
    try {
      await signInAnonymously(auth);
      setShowAuthScreen(false);
    } catch (err) {
      const guestLocal = {
        uid: 'local_guest_default',
        displayName: 'Khách dùng thử (Guest)',
        isLocal: true,
        isAnonymous: true
      };
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(guestLocal));
      setUser(guestLocal);
      setShowAuthScreen(false);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem(LOCAL_SESSION_KEY);
    if (auth && user && !user.isLocal) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Sign out error:', err);
      }
    }
    setUser(null);
    setShowAuthScreen(true);
  };

  // Lưu thực đơn mới vào tài khoản
  const handleSaveCurrentMealPlan = async (e) => {
    e.preventDefault();
    const title = newPlanTitle.trim() || `Thực đơn ngày ${new Date().toLocaleDateString('vi-VN')}`;
    const newEntry = {
      title,
      kcal: Math.round(achieved.kcal),
      protein: Math.round(achieved.protein),
      lipid: Math.round(achieved.lipid),
      carb: Math.round(achieved.carb),
      plan: mealPlan,
      createdAt: Date.now()
    };

    if (user && !user.isLocal && db) {
      try {
        const colRef = collection(db, 'artifacts', appId, 'users', user.uid, 'saved_meal_plans');
        await addDoc(colRef, newEntry);
      } catch (err) {
        console.error('Error saving meal plan:', err);
      }
    } else {
      setSavedMealPlans(prev => [{ id: `local_${Date.now()}`, ...newEntry }, ...prev]);
    }
    setNewPlanTitle('');
    setSavePlanModalOpen(false);
  };

  const handleDeleteSavedPlan = async (planId) => {
    if (user && !user.isLocal && db && !planId.startsWith('local_')) {
      try {
        const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'saved_meal_plans', planId);
        await deleteDoc(docRef);
      } catch (err) {
        console.error('Error deleting plan:', err);
      }
    } else {
      setSavedMealPlans(prev => prev.filter(p => p.id !== planId));
    }
  };

  // --------------------------------------------------------------------------
  // TÍNH TOÁN NHU CẦU DINH DƯỠNG THEO VIỆN DINH DƯỠNG VN (NIN)
  // --------------------------------------------------------------------------
  const targets = useMemo(() => {
    const {
      gender, age, maternityStatus, weight, height,
      palMode, customPal, goal, customKcal, proteinPerKg, lipidPerKg
    } = profile;

    const validAge = Math.max(1, Math.min(100, Math.floor(Number(age) || 25)));
    const validWeight = Math.max(5, Math.min(300, Number(weight) || 60));
    const validHeight = Math.max(50, Math.min(250, Number(height) || 165));
    const ninBracket = mapAgeToNinBracket(validAge);

    // Tính BMI và phân loại theo chuẩn Châu Á - Thái Bình Dương (IDI & WPRO)
    const heightM = validHeight / 100;
    const bmi = Number((validWeight / (heightM * heightM)).toFixed(1));
    let bmiLabel = 'Bình thường';
    let bmiColor = 'text-emerald-700 bg-emerald-50 border-emerald-200';
    if (bmi < 18.5) {
      bmiLabel = 'Thiếu cân (Gầy)';
      bmiColor = 'text-amber-700 bg-amber-50 border-amber-200';
    } else if (bmi >= 23 && bmi < 25) {
      bmiLabel = 'Thừa cân (Tiền béo phì)';
      bmiColor = 'text-orange-700 bg-orange-50 border-orange-200';
    } else if (bmi >= 25) {
      bmiLabel = 'Béo phì';
      bmiColor = 'text-rose-700 bg-rose-50 border-rose-200';
    }

    // Nhu cầu nước khuyến nghị (ml/ngày) theo cân nặng & độ tuổi NIN
    const waterMl = Math.round(validWeight * (validAge <= 14 ? 50 : validAge >= 60 ? 30 : 35));

    // Xác định hệ số PAL thực tế
    const activePal = palMode === 'custom'
      ? Math.max(1.2, Math.min(2.5, Number(customPal) || 1.65))
      : parseFloat(palMode);

    // Công thức Mifflin-St Jeor
    const s = gender === 'male' ? 5 : -161;
    const bmr = Math.round(10 * validWeight + 6.25 * validHeight - 5 * validAge + s);
    const tdee = Math.round(bmr * activePal);

    // Cộng thêm năng lượng thai sản chuẩn NIN nếu là nữ trong độ tuổi sinh đẻ
    let maternityKcal = 0;
    let maternityProteinAdd = 0;
    if (gender === 'female' && validAge >= 15 && validAge <= 49) {
      if (maternityStatus === 'preg_1') { maternityKcal = 50; maternityProteinAdd = 1; }
      if (maternityStatus === 'preg_2') { maternityKcal = 250; maternityProteinAdd = 10; }
      if (maternityStatus === 'preg_3') { maternityKcal = 450; maternityProteinAdd = 31; }
      if (maternityStatus === 'lactating') { maternityKcal = 500; maternityProteinAdd = 19; }
    }

    let targetKcal = tdee + maternityKcal;
    if (goal === 'cut') targetKcal = Math.max(1100, tdee - 450);
    else if (goal === 'bulk') targetKcal = tdee + 350;
    else if (goal === 'custom_kcal') targetKcal = Math.max(800, Number(customKcal) || 2000);

    const targetProtein = Math.round(validWeight * proteinPerKg + maternityProteinAdd);
    const targetLipid = Math.round(validWeight * lipidPerKg);
    const remainingKcal = Math.max(0, targetKcal - (targetProtein * 4 + targetLipid * 9));
    const targetCarb = Math.round(remainingKcal / 4);

    // Lấy RDA cơ sở theo giới tính và nhóm tuổi NIN
    const baseRda = { ...NIN_RDA_DATA[gender][ninBracket.id] };

    // Điều chỉnh vi chất đặc thù cho Phụ nữ mang thai / Cho con bú theo NIN
    if (gender === 'female' && validAge >= 15 && validAge <= 49) {
      if (maternityStatus === 'preg_1' || maternityStatus === 'preg_2' || maternityStatus === 'preg_3') {
        baseRda.ca = 1200;
        baseRda.fe = 41.1; // Bổ sung thêm ~15mg sắt nguyên tố/ngày
        baseRda.zn = 10.0;
        baseRda.i = 200;
        baseRda.se = 60;
        baseRda.vitA = 650;
        baseRda.vitC = 110;
        baseRda.vitB1 = 1.4;
        baseRda.vitB2 = 1.4;
        baseRda.vitB3 = 18;
        baseRda.vitB6 = 1.9;
        baseRda.vitB9 = 600;
        baseRda.vitB12 = 2.6;
        baseRda.fiber = 28;
      } else if (maternityStatus === 'lactating') {
        baseRda.ca = 1300;
        baseRda.fe = 24.0;
        baseRda.zn = 9.5;
        baseRda.i = 200;
        baseRda.se = 70;
        baseRda.vitA = 850;
        baseRda.vitC = 145;
        baseRda.vitB1 = 1.4;
        baseRda.vitB2 = 1.6;
        baseRda.vitB3 = 17;
        baseRda.vitB6 = 2.0;
        baseRda.vitB9 = 500;
        baseRda.vitB12 = 2.8;
        baseRda.fiber = 29;
      }
    }

    return {
      bmr,
      tdee,
      bmi,
      bmiLabel,
      bmiColor,
      waterMl,
      activePal,
      ninBracket,
      targetKcal: Math.round(targetKcal),
      protein: targetProtein,
      lipid: targetLipid,
      carb: targetCarb,
      fiber: baseRda.fiber,
      micros: baseRda
    };
  }, [profile]);

  // --------------------------------------------------------------------------
  // TÍNH TOÁN TỔNG DINH DƯỠNG ĐẠT ĐƯỢC TỪ MEAL PLAN
  // --------------------------------------------------------------------------
  const achieved = useMemo(() => {
    const totals = {
      kcal: 0, protein: 0, lipid: 0, carb: 0, fiber: 0,
      ca: 0, fe: 0, zn: 0, mg: 0, p: 0, k: 0, na: 0, i: 0, se: 0,
      vitA: 0, vitD: 0, vitE: 0, vitK: 0, vitC: 0, vitB1: 0, vitB2: 0, vitB3: 0, vitB6: 0, vitB9: 0, vitB12: 0
    };

    const foodMap = new Map(allFoods.map(f => [f.id, f]));

    Object.values(mealPlan).forEach(items => {
      (items || []).forEach(item => {
        const food = foodMap.get(item.foodId);
        if (!food) return;
        const ratio = item.grams / 100;
        Object.keys(totals).forEach(key => {
          totals[key] += (food[key] || 0) * ratio;
        });
      });
    });

    return totals;
  }, [mealPlan, allFoods]);

  // --------------------------------------------------------------------------
  // TỔNG HỢP DANH SÁCH ĐI CHỢ THÔNG MINH
  // --------------------------------------------------------------------------
  const groceryList = useMemo(() => {
    const foodMap = new Map(allFoods.map(f => [f.id, f]));
    const aggregated = {};

    Object.values(mealPlan).forEach(items => {
      (items || []).forEach(item => {
        const food = foodMap.get(item.foodId);
        if (!food) return;
        if (!aggregated[food.id]) {
          aggregated[food.id] = { food, edibleGramsPerDay: 0 };
        }
        aggregated[food.id].edibleGramsPerDay += item.grams;
      });
    });

    const groupedByAisle = {};
    Object.values(aggregated).forEach(entry => {
      const edibleTotal = Math.round(entry.edibleGramsPerDay * groceryDays);
      const purchaseTotal = Math.round(edibleTotal * (entry.food.wasteFactor || 1.0));
      const aisle = entry.food.groceryAisle || 'Khác';

      if (!groupedByAisle[aisle]) {
        groupedByAisle[aisle] = [];
      }
      groupedByAisle[aisle].push({
        ...entry,
        edibleTotal,
        purchaseTotal
      });
    });

    return groupedByAisle;
  }, [mealPlan, groceryDays, allFoods]);

  // --------------------------------------------------------------------------
  // HANDLERS CHO TRANG QUẢN LÝ DỮ LIỆU (DATA MANAGEMENT)
  // --------------------------------------------------------------------------
  const handleAddCustomFood = (e) => {
    e.preventDefault();
    if (!newCustomFood.name.trim()) return;
    const item = {
      ...newCustomFood,
      id: `custom_${Date.now()}`,
      isCustom: true,
      wasteFactor: 1.0,
      purchaseNote: 'Thực phẩm cá nhân tự thêm',
      kcal: Number(newCustomFood.kcal) || 0,
      protein: Number(newCustomFood.protein) || 0,
      lipid: Number(newCustomFood.lipid) || 0,
      carb: Number(newCustomFood.carb) || 0,
      fiber: Number(newCustomFood.fiber) || 0
    };
    setCustomFoods(prev => [item, ...prev]);
    setNewCustomFood({
      name: '', category: 'Thịt & Trứng', groceryAisle: 'Thịt & Hải sản',
      kcal: 150, protein: 20, lipid: 5, carb: 5, fiber: 1,
      ca: 20, fe: 1.5, zn: 1.2, mg: 25, p: 150, k: 250, na: 60, i: 10, se: 15,
      vitA: 20, vitD: 0, vitE: 0.5, vitK: 5, vitC: 5, vitB1: 0.1, vitB2: 0.1, vitB3: 2, vitB6: 0.2, vitB9: 15, vitB12: 0.5
    });
  };

  const handleDeleteCustomFood = (id) => {
    setCustomFoods(prev => prev.filter(f => f.id !== id));
  };

  const handleLogCurrentWeight = () => {
    const entry = {
      id: `w_${Date.now()}`,
      date: new Date().toLocaleDateString('vi-VN'),
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      weight: Number(profile.weight) || 60,
      bmi: targets.bmi,
      targetKcal: targets.targetKcal
    };
    setWeightLogs(prev => [entry, ...prev]);
  };

  const handleExportAllDataJson = () => {
    const exportPayload = {
      app: 'NutriVN Pro',
      version: '2.2',
      exportedAt: new Date().toISOString(),
      user: { name: userDisplayName, email: user?.email || 'guest' },
      profile,
      mealPlan,
      savedMealPlans,
      customFoods,
      weightLogs,
      checkedGroceryIds
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutrivn-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportDataJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (parsed.profile) setProfile(prev => ({ ...prev, ...parsed.profile }));
        if (parsed.mealPlan) setMealPlan(parsed.mealPlan);
        if (Array.isArray(parsed.savedMealPlans)) setSavedMealPlans(parsed.savedMealPlans);
        if (Array.isArray(parsed.customFoods)) setCustomFoods(parsed.customFoods);
        if (Array.isArray(parsed.weightLogs)) setWeightLogs(parsed.weightLogs);
        if (parsed.checkedGroceryIds) setCheckedGroceryIds(parsed.checkedGroceryIds);
        setImportStatusMsg('✅ Khôi phục toàn bộ dữ liệu thành công!');
        setTimeout(() => setImportStatusMsg(''), 4000);
      } catch {
        setImportStatusMsg('❌ File JSON không hợp lệ hoặc bị hỏng.');
        setTimeout(() => setImportStatusMsg(''), 4000);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAllAccountData = () => {
    setProfile(DEFAULT_PROFILE);
    setMealPlan(SAMPLE_MEAL_PLAN);
    setSavedMealPlans([]);
    setCustomFoods([]);
    setWeightLogs([]);
    setCheckedGroceryIds({});
    setConfirmResetOpen(false);
  };

  // --------------------------------------------------------------------------
  // HANDLERS CHO MEAL PLANNER
  // --------------------------------------------------------------------------
  const handleAddFoodToMeal = (mealSlot, foodId, grams) => {
    if (!foodId || grams <= 0) return;
    const newItem = {
      uid: `item_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      foodId,
      grams: Number(grams)
    };
    setMealPlan(prev => ({
      ...prev,
      [mealSlot]: [...(prev[mealSlot] || []), newItem]
    }));
  };

  const handleUpdateGrams = (mealSlot, uid, newGrams) => {
    const val = Math.max(0, Number(newGrams));
    setMealPlan(prev => ({
      ...prev,
      [mealSlot]: (prev[mealSlot] || []).map(item => item.uid === uid ? { ...item, grams: val } : item)
    }));
  };

  const handleRemoveFood = (mealSlot, uid) => {
    setMealPlan(prev => ({
      ...prev,
      [mealSlot]: (prev[mealSlot] || []).filter(item => item.uid !== uid)
    }));
  };

  const handleClearMealPlan = () => {
    setMealPlan({
      breakfast: [],
      morning_snack: [],
      lunch: [],
      afternoon_snack: [],
      dinner: []
    });
  };

  const handleLoadSampleMealPlan = () => {
    setMealPlan(SAMPLE_MEAL_PLAN);
  };

  const handleCopyGroceryText = () => {
    let text = `🛒 DANH SÁCH ĐI CHỢ NUTRIVN PRO (${groceryDays} NGÀY)\n`;
    text += `Mục tiêu: ${targets.targetKcal} kcal/ngày (P: ${targets.protein}g | L: ${targets.lipid}g | C: ${targets.carb}g)\n`;
    text += `==========================================\n\n`;

    Object.entries(groceryList).forEach(([aisle, items]) => {
      text += `📍 QUẦY: ${aisle.toUpperCase()}\n`;
      items.forEach(item => {
        const checked = checkedGroceryIds[item.food.id] ? '✅' : '⬜';
        text += `${checked} ${item.food.name}: Mua ${item.purchaseTotal}g (Phần ăn: ${item.edibleTotal}g)\n`;
      });
      text += `\n`;
    });

    navigator.clipboard.writeText(text);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 3000);
  };

  const categories = ['Tất cả', 'Ngũ cốc & Khoai củ', 'Thịt & Trứng', 'Thủy hải sản', 'Đậu & Sữa', 'Rau củ & Trái cây', 'Dầu mỡ & Hạt'];

  const filteredModalFoods = useMemo(() => {
    return allFoods.filter(f => {
      const matchCat = modalCategory === 'Tất cả' || f.category === modalCategory;
      const matchSearch = f.name.toLowerCase().includes(modalSearch.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [modalSearch, modalCategory, allFoods]);

  const filteredDbFoods = useMemo(() => {
    return allFoods.filter(f => {
      const matchCat = dbCategory === 'Tất cả' || f.category === dbCategory;
      const matchSearch = f.name.toLowerCase().includes(dbSearch.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [dbSearch, dbCategory, allFoods]);

  // Helper đánh giá trạng thái vi chất
  const getMicroStatus = (achievedVal, targetVal, key) => {
    const pct = targetVal > 0 ? (achievedVal / targetVal) * 100 : 0;
    if (key === 'na') {
      if (achievedVal > 2300) return { pct, type: 'high', color: 'text-rose-600 bg-rose-50 border-rose-200', bar: 'bg-rose-500', label: 'Vượt ngưỡng' };
      if (achievedVal >= 500) return { pct, type: 'optimal', color: 'text-emerald-700 bg-emerald-50 border-emerald-200', bar: 'bg-emerald-500', label: 'Đạt chuẩn' };
      return { pct, type: 'low', color: 'text-amber-700 bg-amber-50 border-amber-200', bar: 'bg-amber-400', label: 'Đang thiếu' };
    }

    if (pct < 80) {
      return { pct, type: 'low', color: 'text-amber-700 bg-amber-50 border-amber-200', bar: 'bg-amber-400', label: 'Đang thiếu' };
    }
    if (pct <= 150) {
      return { pct, type: 'optimal', color: 'text-emerald-700 bg-emerald-50 border-emerald-200', bar: 'bg-emerald-500', label: 'Đạt chuẩn' };
    }
    return { pct, type: 'high', color: 'text-orange-700 bg-orange-50 border-orange-200', bar: 'bg-orange-500', label: 'Vượt ngưỡng' };
  };

  // Thống kê nhanh số vi chất đạt chuẩn
  const microSummaryStats = useMemo(() => {
    let optimal = 0, low = 0, high = 0;
    MICRONUTRIENT_META.forEach(m => {
      const status = getMicroStatus(achieved[m.key], targets.micros[m.key], m.key);
      if (status.type === 'optimal') optimal++;
      else if (status.type === 'low') low++;
      else high++;
    });
    return { optimal, low, high };
  }, [achieved, targets]);

  // Lọc danh sách vi chất theo bộ lọc người dùng chọn
  const filteredMicros = useMemo(() => {
    return MICRONUTRIENT_META.filter(m => {
      if (microFilter === 'all') return true;
      const status = getMicroStatus(achieved[m.key], targets.micros[m.key], m.key);
      return status.type === microFilter;
    });
  }, [microFilter, achieved, targets]);

  // Top 5 thực phẩm giàu vi chất đang chọn để gợi ý bổ sung
  const topFoodsForBoostMicro = useMemo(() => {
    if (!boostMicroKey) return [];
    return [...allFoods]
      .filter(f => f.id !== 'iodized_salt' || boostMicroKey === 'i')
      .sort((a, b) => (b[boostMicroKey] || 0) - (a[boostMicroKey] || 0))
      .slice(0, 5);
  }, [boostMicroKey, allFoods]);

  // Hiển thị màn hình Loading ngắn khi đang kiểm tra phiên đăng nhập
  if (!authInitialized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto animate-pulse">
            <HeartPulse className="w-7 h-7" />
          </div>
          <p className="text-sm font-semibold text-slate-600">Đang kết nối hệ thống NutriVN Pro...</p>
        </div>
      </div>
    );
  }

  // Hiển thị màn hình Đăng nhập / Welcome nếu chưa đăng nhập hoặc bấm Đăng xuất
  if (showAuthScreen && !user) {
    return (
      <AuthWelcomeScreen
        onGuestLogin={handleGuestMode}
        onLocalAuthSuccess={handleLocalAuthSuccess}
      />
    );
  }

  const userDisplayName = user?.isAnonymous
    ? 'Khách dùng thử (Guest)'
    : (user?.displayName || user?.email?.split('@')[0] || 'Thành viên NutriVN');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* Ẩn nút mũi tên tăng/giảm (spinner) mặc định trên ô nhập số để giao diện sạch sẽ */}
      <style>{`
        input[type="number"].no-spinner::-webkit-inner-spin-button,
        input[type="number"].no-spinner::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        input[type="number"].no-spinner {
          -moz-appearance: textfield;
        }
      `}</style>

      {/* ====================================================================
          HEADER & NAVIGATION BAR
         ==================================================================== */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-3 gap-3">
            {/* Brand Logo + User Cloud Status */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 shrink-0">
                  <HeartPulse className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">
                      NutriVN <span className="text-emerald-600">Pro</span>
                    </h1>
                    <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Chuẩn Viện Dinh Dưỡng VN
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">Dinh dưỡng Lâm sàng, 20 Vi chất & Meal Plan</p>
                </div>
              </div>

              {/* Account & Sync Pill (Mobile & Tablet) */}
              <div className="flex lg:hidden items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-700">
                  {syncStatus === 'syncing' ? (
                    <RefreshCw className="w-3.5 h-3.5 text-amber-500 animate-spin" />
                  ) : syncStatus === 'local' ? (
                    <HardDrive className="w-3.5 h-3.5 text-teal-600" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                  )}
                  <span className="max-w-[90px] truncate">{userDisplayName}</span>
                </div>
                <button
                  onClick={handleLogout}
                  title="Đăng xuất / Đổi tài khoản"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Navigation Tabs + Desktop Account Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl overflow-x-auto max-w-full">
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'profile'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <Calculator className="w-4 h-4" />
                  <span>1. Hồ sơ & Nhu cầu NIN</span>
                </button>

                <button
                  onClick={() => setActiveTab('planner')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'planner'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <Utensils className="w-4 h-4" />
                  <span>2. Thực đơn & Vi chất</span>
                  <span className="ml-0.5 px-1.5 py-0.2 text-[11px] rounded-full bg-emerald-100 text-emerald-800 font-bold">
                    {microSummaryStats.optimal}/20
                  </span>
                </button>

                <button
                  onClick={() => setActiveTab('database')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'database'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <Apple className="w-4 h-4" />
                  <span>3. Tra cứu Thực phẩm</span>
                </button>

                <button
                  onClick={() => setActiveTab('grocery')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'grocery'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>4. Đi chợ</span>
                </button>

                <button
                  onClick={() => setActiveTab('data')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === 'data'
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
                >
                  <Database className="w-4 h-4" />
                  <span>5. Quản lý Data</span>
                </button>
              </nav>

              {/* Desktop Account Profile & Sync Status */}
              <div className="hidden lg:flex items-center gap-2.5 pl-3 border-l border-slate-200">
                <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-xl">
                  <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                    {userDisplayName.charAt(0).toUpperCase()}
                  </div>
                  <div className="leading-tight">
                    <div className="text-xs font-bold text-slate-800 max-w-[130px] truncate">
                      {userDisplayName}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-slate-500">
                      {syncStatus === 'syncing' ? (
                        <><RefreshCw className="w-2.5 h-2.5 text-amber-500 animate-spin" /> Đang lưu...</>
                      ) : syncStatus === 'local' ? (
                        <><HardDrive className="w-2.5 h-2.5 text-teal-600" /> Đã lưu tài khoản máy</>
                      ) : syncStatus === 'error' ? (
                        <><CloudOff className="w-2.5 h-2.5 text-rose-500" /> Đã lưu cục bộ</>
                      ) : (
                        <><Cloud className="w-2.5 h-2.5 text-emerald-600" /> Đã đồng bộ đám mây</>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  title="Đăng xuất / Chuyển tài khoản"
                  className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* ====================================================================
          MAIN CONTENT CONTAINER
         ==================================================================== */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* ------------------------------------------------------------------
            TAB 1: HỒ SƠ & TÍNH NHU CẦU KHUYẾN NGHỊ (NIN RDA)
           ------------------------------------------------------------------ */}
        {activeTab === 'profile' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Cột trái: Form nhập chỉ số cơ thể */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900">Thông tin Cá nhân & Thể chất</h2>
                      <p className="text-xs text-slate-500">Tính theo công thức Mifflin-St Jeor & NIN</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Chọn Giới tính */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Giới tính sinh học
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { id: 'male', label: 'Nam giới', icon: '♂' },
                        { id: 'female', label: 'Nữ giới', icon: '♀' }
                      ].map(g => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setProfile({ ...profile, gender: g.id })}
                          className={`py-2.5 px-4 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            profile.gender === g.id
                              ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="text-base">{g.icon}</span>
                          <span>{g.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Nhập Tuổi, Cân nặng, Chiều cao trực tiếp (Không thanh lăn/spinner) */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Chỉ số Nhân trắc (Nhập trực tiếp)
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                        Nhóm NIN: {targets.ninBracket.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Ô nhập Tuổi */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Tuổi (1 – 100)
                        </label>
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="100"
                            step="1"
                            placeholder="26"
                            value={profile.age}
                            onChange={e => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setProfile({ ...profile, age: '' });
                              } else {
                                const parsed = Math.floor(Number(raw));
                                if (!Number.isNaN(parsed)) {
                                  setProfile({ ...profile, age: Math.min(100, Math.max(0, parsed)) });
                                }
                              }
                            }}
                            onBlur={() => {
                              const num = Math.floor(Number(profile.age));
                              if (!num || num < 1) {
                                setProfile({ ...profile, age: 25 });
                              } else if (num > 100) {
                                setProfile({ ...profile, age: 100 });
                              }
                            }}
                            className="no-spinner w-full pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none font-bold text-base text-slate-900 transition-all"
                          />
                          <span className="absolute right-3 text-xs font-semibold text-slate-400 pointer-events-none">
                            tuổi
                          </span>
                        </div>
                      </div>

                      {/* Ô nhập Cân nặng (hỗ trợ số thập phân) */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Cân nặng
                        </label>
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="5"
                            max="300"
                            step="0.1"
                            placeholder="65.5"
                            value={profile.weight}
                            onChange={e => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setProfile({ ...profile, weight: '' });
                              } else {
                                const parsed = parseFloat(raw);
                                if (!Number.isNaN(parsed) && parsed <= 300) {
                                  setProfile({ ...profile, weight: raw });
                                }
                              }
                            }}
                            onBlur={() => {
                              const num = parseFloat(profile.weight);
                              if (!num || num < 5) {
                                setProfile({ ...profile, weight: 60 });
                              } else {
                                setProfile({ ...profile, weight: Number(Math.min(300, num).toFixed(1)) });
                              }
                            }}
                            className="no-spinner w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none font-bold text-base text-slate-900 transition-all"
                          />
                          <span className="absolute right-3 text-xs font-semibold text-slate-400 pointer-events-none">
                            kg
                          </span>
                        </div>
                      </div>

                      {/* Ô nhập Chiều cao (hỗ trợ số thập phân) */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Chiều cao
                        </label>
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            inputMode="decimal"
                            min="50"
                            max="250"
                            step="0.1"
                            placeholder="173.5"
                            value={profile.height}
                            onChange={e => {
                              const raw = e.target.value;
                              if (raw === '') {
                                setProfile({ ...profile, height: '' });
                              } else {
                                const parsed = parseFloat(raw);
                                if (!Number.isNaN(parsed) && parsed <= 250) {
                                  setProfile({ ...profile, height: raw });
                                }
                              }
                            }}
                            onBlur={() => {
                              const num = parseFloat(profile.height);
                              if (!num || num < 50) {
                                setProfile({ ...profile, height: 165 });
                              } else {
                                setProfile({ ...profile, height: Number(Math.min(250, num).toFixed(1)) });
                              }
                            }}
                            className="no-spinner w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none font-bold text-base text-slate-900 transition-all"
                          />
                          <span className="absolute right-3 text-xs font-semibold text-slate-400 pointer-events-none">
                            cm
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Hiển thị nhanh BMI & Nước khuyến nghị */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500 font-medium">Chỉ số BMI:</span>
                        <span className="font-extrabold text-slate-900">{targets.bmi}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${targets.bmiColor}`}>
                          {targets.bmiLabel}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Nước khuyến nghị: <strong className="text-sky-700">{(targets.waterMl / 1000).toFixed(2)} lít</strong> ({targets.waterMl} ml/ngày)
                      </div>
                    </div>

                    {/* Tùy chọn đối tượng đặc biệt nếu là Nữ (15 - 49 tuổi) */}
                    {profile.gender === 'female' && Number(profile.age) >= 15 && Number(profile.age) <= 49 && (
                      <div className="pt-2.5 border-t border-slate-200/70">
                        <label className="flex items-center gap-1.5 text-xs font-semibold text-teal-800 mb-1.5">
                          <Baby className="w-3.5 h-3.5 text-teal-600" />
                          <span>Đối tượng đặc biệt (Chuẩn thai sản NIN):</span>
                        </label>
                        <select
                          value={profile.maternityStatus}
                          onChange={e => setProfile({ ...profile, maternityStatus: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-teal-300 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
                        >
                          <option value="none">Bình thường (Không mang thai / Không cho con bú)</option>
                          <option value="preg_1">Phụ nữ mang thai 3 tháng đầu (+50 kcal, +400mcg Folate)</option>
                          <option value="preg_2">Phụ nữ mang thai 3 tháng giữa (+250 kcal, +10g Đạm)</option>
                          <option value="preg_3">Phụ nữ mang thai 3 tháng cuối (+450 kcal, +31g Đạm)</option>
                          <option value="lactating">Phụ nữ đang cho con bú (+500 kcal, +1300mg Canxi)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Mức độ hoạt động thể lực (PAL) - ĐẦY ĐỦ 4 MỨC CHUẨN NIN */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                      Mức độ hoạt động thể lực (Hệ số PAL - NIN)
                    </label>
                    <div className="space-y-2">
                      {[
                        {
                          val: '1.55',
                          title: 'Hoạt động nhẹ (PAL = 1.55)',
                          desc: 'Nhân viên văn phòng, học sinh, sinh viên, lao động trí óc, ít vận động thể lực.'
                        },
                        {
                          val: '1.76',
                          title: 'Hoạt động vừa (PAL = 1.76)',
                          desc: 'Giáo viên, bán hàng, công nhân dây chuyền nhẹ, tập thể thao trung bình 3–5 buổi/tuần.'
                        },
                        {
                          val: '2.10',
                          title: 'Hoạt động nặng (PAL = 2.10)',
                          desc: 'Công nhân xây dựng, nông dân làm ruộng, vận động viên tập cường độ cao hằng ngày.'
                        },
                        {
                          val: 'custom',
                          title: 'Tùy chỉnh hệ số PAL (Custom PAL)',
                          desc: 'Nhập tay chính xác từ 1.20 đến 2.50 cho calorie cycling hoặc VĐV chuyên nghiệp.'
                        }
                      ].map(item => {
                        const isSelected = profile.palMode === item.val;
                        return (
                          <div
                            key={item.val}
                            onClick={() => setProfile({ ...profile, palMode: item.val })}
                            className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'border-emerald-600 bg-emerald-50/70'
                                : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                                <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                              </div>
                              <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300'
                              }`}>
                                {isSelected && <Check className="w-3 h-3" />}
                              </div>
                            </div>

                            {item.val === 'custom' && isSelected && (
                              <div
                                onClick={e => e.stopPropagation()}
                                className="mt-3 pt-2.5 border-t border-emerald-200/80 flex items-center gap-3"
                              >
                                <label className="text-xs font-bold text-emerald-900">Hệ số PAL (1.20 - 2.50):</label>
                                <input
                                  type="number"
                                  min="1.20"
                                  max="2.50"
                                  step="0.01"
                                  value={profile.customPal}
                                  onChange={e => setProfile({ ...profile, customPal: parseFloat(e.target.value) || 1.65 })}
                                  className="w-24 px-3 py-1.5 rounded-lg border border-emerald-400 bg-white font-bold text-sm text-slate-900 outline-none"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mục tiêu & Tùy chỉnh Macro */}
                  <div className="pt-2 border-t border-slate-100 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                        Mục tiêu Hình thể & Năng lượng
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { id: 'cut', label: 'Giảm mỡ', sub: '-450 kcal' },
                          { id: 'maintain', label: 'Giữ cân', sub: 'TDEE chuẩn' },
                          { id: 'bulk', label: 'Tăng cơ', sub: '+350 kcal' },
                          { id: 'custom_kcal', label: 'Tùy chỉnh', sub: 'Tự nhập' }
                        ].map(g => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setProfile({ ...profile, goal: g.id })}
                            className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                              profile.goal === g.id
                                ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-bold">{g.label}</div>
                            <div className={`text-[10px] ${profile.goal === g.id ? 'text-teal-100' : 'text-slate-500'}`}>{g.sub}</div>
                          </button>
                        ))}
                      </div>

                      {profile.goal === 'custom_kcal' && (
                        <div className="mt-2.5 flex items-center justify-between bg-teal-50 p-3 rounded-xl border border-teal-200">
                          <label className="text-xs font-bold text-teal-900">Mục tiêu Calo tùy chỉnh (kcal):</label>
                          <input
                            type="number"
                            min="800"
                            max="6000"
                            step="50"
                            value={profile.customKcal}
                            onChange={e => setProfile({ ...profile, customKcal: Number(e.target.value) })}
                            className="w-28 px-3 py-1.5 rounded-lg border border-teal-400 bg-white font-bold text-sm text-right text-slate-900 outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Sliders Protein & Lipid */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span className="flex items-center gap-1.5"><Sliders className="w-3.5 h-3.5 text-emerald-600" /> Tỷ lệ Protein (Đạm)</span>
                        <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded font-bold">
                          {profile.proteinPerKg} g/kg ({targets.protein}g)
                        </span>
                      </div>
                      <input
                        type="range"
                        min="1.0"
                        max="2.6"
                        step="0.1"
                        value={profile.proteinPerKg}
                        onChange={e => setProfile({ ...profile, proteinPerKg: parseFloat(e.target.value) })}
                        className="w-full accent-emerald-600 cursor-pointer"
                      />

                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700 pt-1">
                        <span>Tỷ lệ Lipid (Chất béo)</span>
                        <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded font-bold">
                          {profile.lipidPerKg} g/kg ({targets.lipid}g)
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="1.5"
                        step="0.1"
                        value={profile.lipidPerKg}
                        onChange={e => setProfile({ ...profile, lipidPerKg: parseFloat(e.target.value) })}
                        className="w-full accent-amber-500 cursor-pointer"
                      />
                      <p className="text-[11px] text-slate-500">
                        * Glucid (Tinh bột) tự động tính phần năng lượng còn lại: <strong>{targets.carb}g</strong> ({Math.round((targets.carb * 4 / Math.max(1, targets.targetKcal)) * 100)}% tổng Calo).
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cột phải: Kết quả BMR/TDEE & Bảng 20 Vi chất chuẩn NIN */}
              <div className="lg:col-span-7 space-y-6">
                {/* Thẻ Tổng hợp Năng lượng & Đa lượng */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="text-xs font-medium text-slate-500">BMR (Chuyển hóa cơ bản)</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">{targets.bmr}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">kcal / ngày</div>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="text-xs font-medium text-slate-500">TDEE (Tiêu hao thực tế)</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">{targets.tdee}</div>
                    <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">PAL {targets.activePal.toFixed(2)}</div>
                  </div>
                  <div className="bg-gradient-to-br from-emerald-600 to-teal-700 p-4 rounded-2xl text-white shadow-md col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-emerald-100">MỤC TIÊU NĂNG LƯỢNG HẰNG NGÀY</span>
                      <Flame className="w-4 h-4 text-amber-300" />
                    </div>
                    <div className="text-3xl font-extrabold mt-1">{targets.targetKcal} <span className="text-base font-normal text-emerald-100">kcal</span></div>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-emerald-100 mt-1.5 font-medium">
                      <span>P: {targets.protein}g</span>
                      <span>•</span>
                      <span>L: {targets.lipid}g</span>
                      <span>•</span>
                      <span>C: {targets.carb}g</span>
                      <span>•</span>
                      <span>Xơ: {targets.fiber}g</span>
                    </div>
                  </div>
                </div>

                {/* Bảng Đầy đủ 20 Vi chất Khuyến nghị theo Viện Dinh Dưỡng VN */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4 mb-5">
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">
                        Nhu cầu Khuyến nghị 20 Vi chất Thiết yếu (NIN RDA/AI)
                      </h3>
                      <p className="text-xs text-slate-500">
                        Áp dụng cho {profile.gender === 'male' ? 'Nam giới' : 'Nữ giới'} • Tuổi {profile.age || 25} (Khung NIN: <strong>{targets.ninBracket.label}</strong>)
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-teal-50 text-teal-800 text-xs font-semibold border border-teal-200 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      9 Khoáng chất • 11 Vitamin
                    </span>
                  </div>

                  {/* Nhóm Khoáng chất */}
                  <div className="mb-6">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      Nhóm Chất Khoáng (9 chỉ số)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {MICRONUTRIENT_META.filter(m => m.category === 'mineral').map(m => (
                        <div key={m.key} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 hover:border-emerald-300 transition-colors">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs font-semibold text-slate-700">{m.name}</span>
                            <span className="text-sm font-bold text-emerald-700">
                              {targets.micros[m.key]} <span className="text-[11px] font-normal text-slate-500">{m.unit}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1" title={m.desc}>{m.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Nhóm Vitamin */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-teal-700 mb-3 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                      Nhóm Vitamin Tan trong Dầu & Nước (11 chỉ số)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {MICRONUTRIENT_META.filter(m => m.category === 'vitamin').map(m => (
                        <div key={m.key} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 hover:border-teal-300 transition-colors">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs font-semibold text-slate-700">{m.name}</span>
                            <span className="text-sm font-bold text-teal-700">
                              {targets.micros[m.key]} <span className="text-[11px] font-normal text-slate-500">{m.unit}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1" title={m.desc}>{m.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------
            TAB 2: MEAL PLANNER & DASHBOARD THEO DÕI 20 VI CHẤT TRỰC QUAN
           ------------------------------------------------------------------ */}
        {activeTab === 'planner' && (
          <div className="space-y-6">
            {/* Thanh công cụ nhanh & Quản lý Thực đơn đã lưu */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Trình Xây Dựng Thực Đơn & Phân Tích 20 Vi Chất</h2>
                  <p className="text-xs text-slate-500">Điều chỉnh khối lượng từng món ăn hoặc bấm vào vi chất đang thiếu để xem gợi ý thực phẩm bổ sung</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setSavePlanModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Lưu thực đơn này</span>
                  </button>
                  <button
                    onClick={handleLoadSampleMealPlan}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Gợi ý thực đơn mẫu chuẩn NIN</span>
                  </button>
                  <button
                    onClick={handleClearMealPlan}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-xs font-semibold transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Xóa trắng</span>
                  </button>
                </div>
              </div>

              {/* Thanh danh sách thực đơn đã lưu theo tài khoản */}
              {savedMealPlans.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5 text-teal-600" />
                    <span>Thực đơn đã lưu trong tài khoản ({savedMealPlans.length}):</span>
                  </div>
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {savedMealPlans.map(sp => (
                      <div
                        key={sp.id}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:border-teal-400 shrink-0 transition-all"
                      >
                        <button
                          onClick={() => setMealPlan(sp.plan)}
                          className="text-left cursor-pointer"
                        >
                          <div className="text-xs font-bold text-slate-800 hover:text-teal-700">{sp.title}</div>
                          <div className="text-[10px] text-slate-500">
                            {sp.kcal} kcal • P: {sp.protein}g | L: {sp.lipid}g | C: {sp.carb}g
                          </div>
                        </button>
                        <button
                          onClick={() => handleDeleteSavedPlan(sp.id)}
                          title="Xóa thực đơn đã lưu"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Dashboard Tổng hợp Đa lượng (Progress Bars) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Năng lượng (Calo)', val: Math.round(achieved.kcal), max: targets.targetKcal, unit: 'kcal', color: 'bg-emerald-600', text: 'text-emerald-700' },
                  { label: 'Protein (Chất đạm)', val: achieved.protein.toFixed(1), max: targets.protein, unit: 'g', color: 'bg-sky-600', text: 'text-sky-700' },
                  { label: 'Lipid (Chất béo)', val: achieved.lipid.toFixed(1), max: targets.lipid, unit: 'g', color: 'bg-amber-500', text: 'text-amber-700' },
                  { label: 'Glucid (Tinh bột)', val: achieved.carb.toFixed(1), max: targets.carb, unit: 'g', color: 'bg-indigo-500', text: 'text-indigo-700' },
                  { label: 'Chất xơ (Fiber)', val: achieved.fiber.toFixed(1), max: targets.fiber, unit: 'g', color: 'bg-teal-600', text: 'text-teal-700' }
                ].map((macro, idx) => {
                  const pct = macro.max > 0 ? Math.min(100, Math.round((Number(macro.val) / macro.max) * 100)) : 0;
                  const rawPct = macro.max > 0 ? Math.round((Number(macro.val) / macro.max) * 100) : 0;
                  return (
                    <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1">
                        <span>{macro.label}</span>
                        <span className={macro.text}>{rawPct}%</span>
                      </div>
                      <div className="flex items-baseline gap-1 mb-2">
                        <span className="text-xl font-extrabold text-slate-900">{macro.val}</span>
                        <span className="text-xs text-slate-500">/ {macro.max} {macro.unit}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${rawPct > 115 ? 'bg-rose-500' : macro.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Layout 2 Cột: Trái (5 Bữa ăn) - Phải (Bảng theo dõi 20 Vi chất & Bộ lọc) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* CỘT TRÁI: CÁC BỮA ĂN */}
              <div className="lg:col-span-6 space-y-4">
                {MEAL_SLOTS.map(slot => {
                  const items = mealPlan[slot.id] || [];
                  const foodMap = new Map(allFoods.map(f => [f.id, f]));

                  let mealKcal = 0, mealP = 0, mealL = 0, mealC = 0;
                  items.forEach(item => {
                    const f = foodMap.get(item.foodId);
                    if (f) {
                      const r = item.grams / 100;
                      mealKcal += f.kcal * r;
                      mealP += f.protein * r;
                      mealL += f.lipid * r;
                      mealC += f.carb * r;
                    }
                  });

                  return (
                    <div key={slot.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{slot.icon}</span>
                          <div>
                            <h3 className="font-bold text-sm text-slate-900">{slot.name}</h3>
                            <p className="text-[11px] text-slate-500">
                              {slot.time} • {Math.round(mealKcal)} kcal (P: {mealP.toFixed(0)}g | L: {mealL.toFixed(0)}g | C: {mealC.toFixed(0)}g)
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setAddFoodModal({ open: true, mealSlot: slot.id });
                            setSelectedFoodToAdd(FOOD_DATABASE[0]);
                            setGramsToAdd(100);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Thêm món</span>
                        </button>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {items.length === 0 ? (
                          <div className="py-5 text-center text-xs text-slate-400">
                            Chưa có thực phẩm. Nhấn "+ Thêm món" để thêm vào {slot.name.toLowerCase()}.
                          </div>
                        ) : (
                          items.map(item => {
                            const f = foodMap.get(item.foodId);
                            if (!f) return null;
                            const r = item.grams / 100;
                            return (
                              <div key={item.uid} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-sm text-slate-800 truncate">{f.name}</div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    <span className="font-medium text-emerald-700">{Math.round(f.kcal * r)} kcal</span> • P: {(f.protein * r).toFixed(1)}g • L: {(f.lipid * r).toFixed(1)}g • C: {(f.carb * r).toFixed(1)}g
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <div className="relative flex items-center">
                                    <input
                                      type="number"
                                      min="0"
                                      max="2000"
                                      step="5"
                                      value={item.grams}
                                      onChange={e => handleUpdateGrams(slot.id, item.uid, e.target.value)}
                                      className="w-20 pl-2.5 pr-6 py-1.5 text-right text-sm font-bold text-slate-900 bg-slate-100 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-600 outline-none"
                                    />
                                    <span className="absolute right-2 text-[11px] font-medium text-slate-400 pointer-events-none">g</span>
                                  </div>
                                  <button
                                    onClick={() => handleRemoveFood(slot.id, item.uid)}
                                    title="Xóa món"
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* CỘT PHẢI: BẢNG THEO DÕI CHI TIẾT 20 VI CHẤT + BỘ LỌC + GỢI Ý BỔ SUNG */}
              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm sticky top-24 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-emerald-600" />
                      <span>Theo Dõi 20 Vi Chất Thời Gian Thực</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">Chuẩn NIN ({targets.ninBracket.label})</p>
                  </div>

                  {/* Bộ lọc trạng thái vi chất */}
                  <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-semibold">
                    <button
                      onClick={() => setMicroFilter('all')}
                      className={`px-2 py-1 rounded-lg cursor-pointer ${microFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}
                    >
                      Tất cả (20)
                    </button>
                    <button
                      onClick={() => setMicroFilter('low')}
                      className={`px-2 py-1 rounded-lg cursor-pointer ${microFilter === 'low' ? 'bg-amber-500 text-white shadow-xs' : 'text-amber-700'}`}
                    >
                      Thiếu ({microSummaryStats.low})
                    </button>
                    <button
                      onClick={() => setMicroFilter('optimal')}
                      className={`px-2 py-1 rounded-lg cursor-pointer ${microFilter === 'optimal' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-700'}`}
                    >
                      Đạt ({microSummaryStats.optimal})
                    </button>
                    <button
                      onClick={() => setMicroFilter('high')}
                      className={`px-2 py-1 rounded-lg cursor-pointer ${microFilter === 'high' ? 'bg-orange-500 text-white shadow-xs' : 'text-orange-700'}`}
                    >
                      Vượt ({microSummaryStats.high})
                    </button>
                  </div>
                </div>

                {/* Hộp Gợi ý Thực phẩm giàu vi chất nếu người dùng bấm vào nút Gợi ý */}
                {boostMicroKey && (
                  <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                        <Lightbulb className="w-4 h-4 text-amber-600" />
                        <span>Top thực phẩm Việt giàu {MICRONUTRIENT_META.find(m => m.key === boostMicroKey)?.name}:</span>
                      </div>
                      <button
                        onClick={() => setBoostMicroKey(null)}
                        className="p-1 text-amber-700 hover:bg-amber-100 rounded-lg cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {topFoodsForBoostMicro.map(f => {
                        const meta = MICRONUTRIENT_META.find(m => m.key === boostMicroKey);
                        return (
                          <div key={f.id} className="bg-white p-2 rounded-lg border border-amber-200/80 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-800 truncate">{f.name}</div>
                              <div className="text-[10px] text-amber-700 font-bold">
                                {f[boostMicroKey]} {meta?.unit} / 100g
                              </div>
                            </div>
                            <button
                              onClick={() => handleAddFoodToMeal('lunch', f.id, 100)}
                              className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold shrink-0 cursor-pointer"
                            >
                              +100g Trưa
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Danh sách 20 vi chất */}
                <div className="max-h-[600px] overflow-y-auto pr-1 space-y-2">
                  {filteredMicros.map(m => {
                    const currentVal = achieved[m.key] || 0;
                    const targetVal = targets.micros[m.key] || 1;
                    const status = getMicroStatus(currentVal, targetVal, m.key);
                    const displayCurrent = currentVal >= 100 ? Math.round(currentVal) : currentVal.toFixed(1);

                    return (
                      <div key={m.key} className="p-2.5 rounded-xl border border-slate-100 hover:border-slate-200 bg-slate-50/40 transition-all">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded shrink-0 ${
                              m.category === 'mineral' ? 'bg-slate-200/80 text-slate-700' : 'bg-teal-100/80 text-teal-800'
                            }`}>
                              {m.category === 'mineral' ? 'Khoáng' : 'Vit'}
                            </span>
                            <span className="font-semibold text-xs text-slate-800 truncate">{m.name}</span>
                            {status.type === 'low' && (
                              <button
                                onClick={() => setBoostMicroKey(m.key)}
                                title="Xem gợi ý thực phẩm giàu vi chất này"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-800 text-[10px] font-bold shrink-0 cursor-pointer"
                              >
                                <Lightbulb className="w-2.5 h-2.5" />
                                <span>Gợi ý</span>
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-bold text-slate-900">
                              {displayCurrent} <span className="font-normal text-slate-400">/ {targetVal} {m.unit}</span>
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border min-w-[52px] text-center ${status.color}`}>
                              {Math.round(status.pct)}%
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${status.bar}`}
                            style={{ width: `${Math.min(100, status.pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------
            TAB 3: TRA CỨU THÀNH PHẦN DINH DƯỠNG THỰC PHẨM VIỆT NAM
           ------------------------------------------------------------------ */}
        {activeTab === 'database' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Bảng Thành Phần Thực Phẩm Việt Nam (Chuẩn NIN)</h2>
                  <p className="text-xs text-slate-500">Giá trị dinh dưỡng tính trên 100g phần thực phẩm ăn được</p>
                </div>
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm thực phẩm (vd: bún, phở, bí đỏ, cải bó xôi)..."
                    value={dbSearch}
                    onChange={e => setDbSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setDbCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      dbCategory === cat
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredDbFoods.map(food => {
                  const isSelected = inspectFood?.id === food.id;
                  return (
                    <div
                      key={food.id}
                      onClick={() => setInspectFood(food)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50/60 border-emerald-600 ring-2 ring-emerald-600/20 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 mb-1">
                            {food.category}
                          </span>
                          <h3 className="font-bold text-sm text-slate-900">{food.name}</h3>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-base font-extrabold text-emerald-700">{food.kcal}</span>
                          <span className="block text-[10px] text-slate-400">kcal/100g</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5 mt-3 pt-3 border-t border-slate-100 text-center">
                        <div className="bg-slate-50 rounded-lg py-1">
                          <div className="text-[10px] text-slate-400">Đạm (P)</div>
                          <div className="text-xs font-bold text-sky-700">{food.protein}g</div>
                        </div>
                        <div className="bg-slate-50 rounded-lg py-1">
                          <div className="text-[10px] text-slate-400">Béo (L)</div>
                          <div className="text-xs font-bold text-amber-700">{food.lipid}g</div>
                        </div>
                        <div className="bg-slate-50 rounded-lg py-1">
                          <div className="text-[10px] text-slate-400">Bột (C)</div>
                          <div className="text-xs font-bold text-indigo-700">{food.carb}g</div>
                        </div>
                        <div className="bg-slate-50 rounded-lg py-1">
                          <div className="text-[10px] text-slate-400">Chất xơ</div>
                          <div className="text-xs font-bold text-teal-700">{food.fiber}g</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cột phải: Bảng chi tiết 20 vi chất & Thêm nhanh vào thực đơn */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm sticky top-24 space-y-4">
                {inspectFood ? (
                  <>
                    <div className="border-b border-slate-100 pb-3">
                      <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 mb-1">
                        {inspectFood.category}
                      </span>
                      <h3 className="text-lg font-bold text-slate-900">{inspectFood.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Quy đổi đi chợ: {inspectFood.purchaseNote} (Hệ số thải bỏ: x{inspectFood.wasteFactor || 1})
                      </p>
                    </div>

                    {/* Thêm nhanh vào Meal Plan */}
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5">
                      <div className="text-xs font-bold text-slate-700">Thêm nhanh vào thực đơn hôm nay:</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={quickAddMealSlot}
                          onChange={e => setQuickAddMealSlot(e.target.value)}
                          className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 outline-none"
                        >
                          {MEAL_SLOTS.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            min="1"
                            max="2000"
                            step="5"
                            value={quickAddGrams}
                            onChange={e => setQuickAddGrams(Number(e.target.value))}
                            className="w-20 pl-2.5 pr-6 py-2 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 outline-none"
                          />
                          <span className="absolute right-2 text-[10px] text-slate-400">g</span>
                        </div>
                        <button
                          onClick={() => {
                            handleAddFoodToMeal(quickAddMealSlot, inspectFood.id, quickAddGrams);
                            setActiveTab('planner');
                          }}
                          className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>Thêm</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Chi tiết 20 vi chất trên 100g */}
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Hàm lượng 20 Vi chất (trên 100g ăn được)
                      </div>
                      <div className="max-h-[420px] overflow-y-auto grid grid-cols-2 gap-2 pr-1">
                        {MICRONUTRIENT_META.map(m => (
                          <div key={m.key} className="p-2 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
                            <span className="text-slate-600 truncate pr-1">{m.name}</span>
                            <span className="font-bold text-slate-900 shrink-0">
                              {inspectFood[m.key] ?? 0} <span className="text-[10px] font-normal text-slate-400">{m.unit}</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Chọn một thực phẩm bên trái để xem chi tiết 20 vi chất.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------
            TAB 4: DANH SÁCH ĐI CHỢ THÔNG MINH (GROCERY LIST)
           ------------------------------------------------------------------ */}
        {activeTab === 'grocery' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-emerald-600" />
                  <span>Danh Sách Đi Chợ Thông Minh (Đã Tính Hao Hụt Sơ Chế)</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tự động cộng dồn nguyên liệu từ thực đơn và quy đổi sang trọng lượng thực tế cần mua ngoài chợ/siêu thị
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  {[1, 3, 5, 7].map(days => (
                    <button
                      key={days}
                      onClick={() => setGroceryDays(days)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        groceryDays === days ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {days} ngày
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleCopyGroceryText}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  <span>{copiedToast ? 'Đã sao chép!' : 'Sao chép danh sách'}</span>
                </button>
              </div>
            </div>

            {Object.keys(groceryList).length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
                <ShoppingCart className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="font-bold text-slate-700">Thực đơn hiện đang trống</h3>
                <p className="text-xs text-slate-500">Hãy thêm các món ăn ở Tab 2 (Thực đơn & Vi chất) để tự động tạo danh sách đi chợ.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {Object.entries(groceryList).map(([aisle, items]) => (
                  <div key={aisle} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between">
                      <h3 className="font-bold text-sm text-emerald-900">📍 {aisle}</h3>
                      <span className="text-[11px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                        {items.length} món
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {items.map(item => {
                        const isChecked = !!checkedGroceryIds[item.food.id];
                        return (
                          <div
                            key={item.food.id}
                            onClick={() =>
                              setCheckedGroceryIds(prev => ({
                                ...prev,
                                [item.food.id]: !prev[item.food.id]
                              }))
                            }
                            className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                              isChecked ? 'bg-slate-50/80 opacity-60' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-md border flex items-center justify-center mt-0.5 shrink-0 ${
                              isChecked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                            }`}>
                              {isChecked && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className={`font-semibold text-sm ${isChecked ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                                {item.food.name}
                              </div>
                              <div className="text-xs font-bold text-emerald-700 mt-0.5">
                                Cần mua: {item.purchaseTotal >= 1000 ? `${(item.purchaseTotal / 1000).toFixed(2)} kg` : `${item.purchaseTotal} g`}
                                <span className="font-normal text-slate-500 ml-1">
                                  (Phần ăn: {item.edibleTotal}g)
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{item.food.purchaseNote}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------------
            TAB 5: TRANG QUẢN LÝ DỮ LIỆU (DATA MANAGEMENT CENTER)
           ------------------------------------------------------------------ */}
        {activeTab === 'data' && (
          <div className="space-y-6">
            {/* Header & Công cụ Sao lưu / Khôi phục JSON */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Database className="w-5 h-5 text-emerald-600" />
                  <span>Trung Tâm Quản Lý Dữ Liệu Tài Khoản</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Quản lý thực đơn đã lưu, thêm món ăn cá nhân vào từ điển NIN, theo dõi nhật ký cân nặng và sao lưu/khôi phục dữ liệu JSON.
                </p>
                {importStatusMsg && (
                  <p className="text-xs font-bold text-emerald-700 mt-2">{importStatusMsg}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={handleExportAllDataJson}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất Backup (.JSON)</span>
                </button>

                <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all cursor-pointer">
                  <Upload className="w-4 h-4 text-teal-600" />
                  <span>Nhập dữ liệu (.JSON)</span>
                  <input type="file" accept=".json" onChange={handleImportDataJson} className="hidden" />
                </label>

                <button
                  onClick={() => setConfirmResetOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-all cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset dữ liệu</span>
                </button>
              </div>
            </div>

            {/* 4 Thẻ Thống Kê Tổng Quan Kho Dữ Liệu */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Chế độ lưu trữ</div>
                <div className="text-lg font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                  {syncStatus === 'local' ? (
                    <><HardDrive className="w-4 h-4 text-teal-600" /><span>Cục bộ (Trình duyệt)</span></>
                  ) : (
                    <><Cloud className="w-4 h-4 text-emerald-600" /><span>Đám mây (Cloud)</span></>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">ID: {user?.uid}</div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Mẫu thực đơn đã lưu</div>
                <div className="text-2xl font-extrabold text-teal-700 mt-1">{savedMealPlans.length}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Sẵn sàng nạp 1 chạm</div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Món ăn cá nhân tự tạo</div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-1">{customFoods.length}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Tích hợp vào từ điển</div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Bản ghi nhật ký cân nặng</div>
                <div className="text-2xl font-extrabold text-indigo-700 mt-1">{weightLogs.length}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Hiện tại: {profile.weight} kg</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* CỘT TRÁI: THÊM & QUẢN LÝ MÓN ĂN CÁ NHÂN (CUSTOM FOODS) */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-emerald-600" />
                    <span>Thêm Thực Phẩm / Món Ăn Cá Nhân (Tính trên 100g)</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bổ sung các món ăn đặc thù hoặc thực phẩm bổ sung (Whey, sữa hạt, món chế biến sẵn...) để dùng trong Meal Planner.
                  </p>
                </div>

                <form onSubmit={handleAddCustomFood} className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Tên món ăn / thực phẩm *</label>
                      <input
                        type="text"
                        required
                        placeholder="VD: Whey Protein Isolate, Phở bò tái..."
                        value={newCustomFood.name}
                        onChange={e => setNewCustomFood({ ...newCustomFood, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Nhóm thực phẩm</label>
                      <select
                        value={newCustomFood.category}
                        onChange={e => setNewCustomFood({ ...newCustomFood, category: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold outline-none focus:border-emerald-600"
                      >
                        {categories.filter(c => c !== 'Tất cả').map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {[
                      { key: 'kcal', label: 'Calo (kcal)' },
                      { key: 'protein', label: 'Đạm P (g)' },
                      { key: 'lipid', label: 'Béo L (g)' },
                      { key: 'carb', label: 'Bột C (g)' },
                      { key: 'fiber', label: 'Chất xơ (g)' }
                    ].map(field => (
                      <div key={field.key}>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">{field.label}</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={newCustomFood[field.key]}
                          onChange={e => setNewCustomFood({ ...newCustomFood, [field.key]: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 outline-none focus:border-emerald-600"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-slate-200/70">
                    {[
                      { key: 'ca', label: 'Canxi (mg)' },
                      { key: 'fe', label: 'Sắt (mg)' },
                      { key: 'zn', label: 'Kẽm (mg)' },
                      { key: 'vitA', label: 'Vit A (mcg)' },
                      { key: 'vitC', label: 'Vit C (mg)' },
                      { key: 'vitD', label: 'Vit D (mcg)' }
                    ].map(m => (
                      <div key={m.key}>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">{m.label}</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={newCustomFood[m.key]}
                          onChange={e => setNewCustomFood({ ...newCustomFood, [m.key]: Number(e.target.value) })}
                          className="w-full px-2 py-1 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-800 outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    + Lưu vào Kho Thực Phẩm Cá Nhân
                  </button>
                </form>

                {/* Danh sách món ăn cá nhân đã tạo */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Danh sách thực phẩm tự tạo ({customFoods.length})
                  </h4>
                  {customFoods.length === 0 ? (
                    <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                      Chưa có món ăn cá nhân nào. Bạn có thể thêm món ở form phía trên.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {customFoods.map(cf => (
                        <div key={cf.id} className="p-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50">
                          <div>
                            <div className="font-bold text-xs text-slate-900">{cf.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {cf.category} • {cf.kcal} kcal (P: {cf.protein}g | L: {cf.lipid}g | C: {cf.carb}g)
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteCustomFood(cf.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* CỘT PHẢI: NHẬT KÝ CÂN NẶNG & QUẢN LÝ THỰC ĐƠN ĐÃ LƯU */}
              <div className="lg:col-span-5 space-y-6">
                {/* Nhật ký Cân nặng & BMI */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <Scale className="w-4 h-4 text-indigo-600" />
                        <span>Nhật Ký Theo Dõi Cân Nặng & BMI</span>
                      </h3>
                      <p className="text-[11px] text-slate-500">Ghi lại mốc cân nặng hiện tại ({profile.weight} kg)</p>
                    </div>
                    <button
                      onClick={handleLogCurrentWeight}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      + Ghi mốc hôm nay
                    </button>
                  </div>

                  {weightLogs.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Chưa có lịch sử cân nặng. Bấm "+ Ghi mốc hôm nay" để lưu tiến trình.
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                      {weightLogs.map(log => (
                        <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <span className="font-bold text-slate-800">{log.weight} kg</span>
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              BMI {log.bmi}
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">{log.date} lúc {log.time}</div>
                          </div>
                          <button
                            onClick={() => setWeightLogs(prev => prev.filter(w => w.id !== log.id))}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Danh sách Thực đơn đã lưu */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <FileJson className="w-4 h-4 text-teal-600" />
                      <span>Quản Lý Mẫu Thực Đơn Đã Lưu ({savedMealPlans.length})</span>
                    </h3>
                  </div>

                  {savedMealPlans.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      Chưa có mẫu thực đơn nào được lưu. Bạn có thể lưu ở Tab 2 (Thực đơn & Vi chất).
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {savedMealPlans.map(sp => (
                        <div key={sp.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-slate-900 truncate">{sp.title}</div>
                            <div className="text-[11px] text-slate-500">
                              {sp.kcal} kcal • P: {sp.protein}g | L: {sp.lipid}g | C: {sp.carb}g
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => {
                                setMealPlan(sp.plan);
                                setActiveTab('planner');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Áp dụng
                            </button>
                            <button
                              onClick={() => handleDeleteSavedPlan(sp.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modal xác nhận Reset toàn bộ dữ liệu */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 text-base">Xác nhận đặt lại toàn bộ dữ liệu?</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Thao tác này sẽ đưa hồ sơ, thực đơn, món ăn tự tạo và nhật ký cân nặng về trạng thái mặc định ban đầu. Bạn nên xuất file Backup (.JSON) trước khi xóa.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleResetAllAccountData}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Xác nhận Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL LƯU THỰC ĐƠN MỚI VÀO TÀI KHOẢN
         ==================================================================== */}
      {savePlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCurrentMealPlan}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Lưu mẫu thực đơn hiện tại</h3>
              <button
                type="button"
                onClick={() => setSavePlanModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Thực đơn này ({Math.round(achieved.kcal)} kcal • P: {Math.round(achieved.protein)}g) sẽ được lưu vào tài khoản của bạn để sử dụng lại bất cứ lúc nào.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tên thực đơn</label>
              <input
                type="text"
                required
                placeholder="VD: Thực đơn ngày tập chân 2500 kcal..."
                value={newPlanTitle}
                onChange={e => setNewPlanTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-teal-600 outline-none text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSavePlanModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                Lưu thực đơn
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ====================================================================
          MODAL THÊM THỰC PHẨM VÀO BỮA ĂN
         ==================================================================== */}
      {addFoodModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-slate-900">
                  Thêm thực phẩm vào {MEAL_SLOTS.find(s => s.id === addFoodModal.mealSlot)?.name}
                </h3>
                <p className="text-xs text-slate-500">Chọn món từ dữ liệu chuẩn Viện Dinh Dưỡng và nhập khối lượng</p>
              </div>
              <button
                onClick={() => setAddFoodModal({ open: false, mealSlot: 'breakfast' })}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm tên thực phẩm..."
                  value={modalSearch}
                  onChange={e => setModalSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:border-emerald-600"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setModalCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      modalCategory === cat ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-2">
              {filteredModalFoods.map(food => {
                const active = selectedFoodToAdd?.id === food.id;
                return (
                  <div
                    key={food.id}
                    onClick={() => setSelectedFoodToAdd(food)}
                    className={`p-3 my-1 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                      active ? 'bg-emerald-50 border border-emerald-500' : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{food.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {food.category} • P: {food.protein}g | L: {food.lipid}g | C: {food.carb}g
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-sm text-emerald-700">{food.kcal} kcal</span>
                      <span className="block text-[10px] text-slate-400">/ 100g</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold text-slate-700">Khối lượng (gram):</label>
                <input
                  type="number"
                  min="1"
                  max="2000"
                  step="5"
                  value={gramsToAdd}
                  onChange={e => setGramsToAdd(Number(e.target.value))}
                  className="w-24 px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-sm text-slate-900 outline-none focus:border-emerald-600"
                />
                {selectedFoodToAdd && (
                  <span className="text-xs font-semibold text-emerald-700">
                    ≈ {Math.round((selectedFoodToAdd.kcal * gramsToAdd) / 100)} kcal
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  onClick={() => setAddFoodModal({ open: false, mealSlot: 'breakfast' })}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  disabled={!selectedFoodToAdd || gramsToAdd <= 0}
                  onClick={() => {
                    handleAddFoodToMeal(addFoodModal.mealSlot, selectedFoodToAdd.id, gramsToAdd);
                    setAddFoodModal({ open: false, mealSlot: 'breakfast' });
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  + Thêm vào bữa ăn
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}