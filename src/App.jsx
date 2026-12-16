import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Calculator,
  Receipt,
  Scale,
  Plus,
  Minus,
  Check,
  Copy,
  Trash2,
  Pencil,
  Wine,
  UserPlus,
  RotateCcw,
  AlertTriangle,
  ArrowRight,
  Flame,
  X,
  Users,
  History,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Sparkles,
  DollarSign,
  Radio,
  LogOut,
  Lock,
  Unlock,
  CheckCircle2,
  Circle,
  ClipboardList,
  Undo2,
  ShoppingBag,
} from 'lucide-react';

const SUPABASE_URL = 'https://ogjtigftztbsrcoshxsa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bk4UFGZ-V0BfiaWGYUNcbg_pd8SXfoY';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const STORAGE_KEY = 'no_me_robes_raton_v2';
const HISTORY_STORAGE_KEY = 'no_me_robes_raton_history_v1';

const MAX_PARTICIPANT_NAME_LEN = 20;
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEFAULT_TITLES = {
  asado: 'Asado',
  general: 'General',
};

const SMED_CHIPS = [
  { id: 'carniceria', emoji: '🥩', label: 'Carnicería', type: 'general' },
  { id: 'alcohol', emoji: '🍺', label: 'Alcohol', type: 'alcohol' },
  { id: 'papas', emoji: '🍟', label: 'Papas fritas', type: 'general' },
  { id: 'hielo', emoji: '🧊', label: 'Hielo', type: 'general' },
  { id: 'carbon', emoji: '🪵', label: 'Carbón', type: 'general' },
  { id: 'pan', emoji: '🥖', label: 'Pan', type: 'general' },
];

const DEFAULT_STATE = {
  hasSelectedMode: false,
  mode: 'asado', // 'asado' | 'general'
  eventTitle: 'Asado',
  isCustomTitle: false,
  activeTab: 'calc', // 'calc' | 'expenses' | 'summary'
  roundTo100: false,
  isClosed: false,
  paidTransfers: {},
  activityLog: [],
  calc: {
    adultsNormal: 4,
    adultsBig: 2,
    kids: 0,
    options: {
      achuras: true,
      pan: true,
      ensalada: true,
      papasFritas: false,
      alcohol: true,
      gaseosas: true,
      hielo: true,
    },
    checkedItems: {},
    assignedItems: {},
  },
  participants: [],
  expenses: [],
};

const formatARS = (amount) => {
  const rounded = Math.round(amount || 0);
  return '$' + rounded.toLocaleString('es-AR');
};

const formatDigitsES = (digits) => {
  if (!digits) return '';
  return Number(digits).toLocaleString('es-AR');
};

const roundQty = (num, decimals = 1) => {
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
};

const formatTimeAR = (isoString = new Date().toISOString()) => {
  try {
    return new Date(isoString).toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

const formatDateAR = (isoString) => {
  try {
    return new Date(isoString).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

const sanitizeRoomCode = (raw) =>
  raw
    ? raw
        .trim()
        .toUpperCase()
        .replace(/.*SALA=/, '')
        .replace(/[^A-Z0-9-]/g, '')
        .slice(0, 20)
    : '';

const getRoomFromURL = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    return sanitizeRoomCode(params.get('sala'));
  } catch {
    return '';
  }
};

const setRoomInURL = (code) => {
  try {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('sala', code);
    } else {
      url.searchParams.delete('sala');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // Ignorar en entornos restringidos
  }
};

const generateRoomCode = () => {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
};

const normalizeCalcOptions = (rawOptions = {}) => {
  const legacyPanEnsalada =
    typeof rawOptions.panEnsalada === 'boolean' ? rawOptions.panEnsalada : undefined;
  return {
    ...DEFAULT_STATE.calc.options,
    ...rawOptions,
    pan:
      typeof rawOptions.pan === 'boolean'
        ? rawOptions.pan
        : legacyPanEnsalada ?? DEFAULT_STATE.calc.options.pan,
    ensalada:
      typeof rawOptions.ensalada === 'boolean'
        ? rawOptions.ensalada
        : legacyPanEnsalada ?? DEFAULT_STATE.calc.options.ensalada,
    papasFritas:
      typeof rawOptions.papasFritas === 'boolean'
        ? rawOptions.papasFritas
        : DEFAULT_STATE.calc.options.papasFritas,
  };
};

const extractSyncableData = (fullState) => ({
  mode: fullState.mode,
  eventTitle: fullState.eventTitle,
  isCustomTitle: Boolean(fullState.isCustomTitle),
  roundTo100: Boolean(fullState.roundTo100),
  isClosed: Boolean(fullState.isClosed),
  paidTransfers: fullState.paidTransfers || {},
  activityLog: Array.isArray(fullState.activityLog)
    ? fullState.activityLog.slice(0, 60)
    : [],
  calc: fullState.calc,
  participants: fullState.participants,
  expenses: fullState.expenses,
});

const mergeRemoteData = (prev, remoteData) => {
  if (!remoteData || typeof remoteData !== 'object') return prev;
  const mode = remoteData.mode === 'general' ? 'general' : 'asado';
  const nextActiveTab =
    mode === 'general' && prev.activeTab === 'calc' ? 'expenses' : prev.activeTab;

  return {
    ...prev,
    hasSelectedMode: true,
    mode,
    activeTab: nextActiveTab,
    eventTitle: remoteData.eventTitle || DEFAULT_TITLES[mode],
    isCustomTitle: Boolean(remoteData.isCustomTitle),
    roundTo100: Boolean(remoteData.roundTo100),
    isClosed: Boolean(remoteData.isClosed),
    paidTransfers:
      remoteData.paidTransfers && typeof remoteData.paidTransfers === 'object'
        ? remoteData.paidTransfers
        : {},
    activityLog: Array.isArray(remoteData.activityLog) ? remoteData.activityLog : [],
    calc: {
      ...DEFAULT_STATE.calc,
      ...(remoteData.calc || {}),
      options: normalizeCalcOptions(remoteData.calc?.options),
      checkedItems: remoteData.calc?.checkedItems || {},
      assignedItems: remoteData.calc?.assignedItems || {},
    },
    participants: Array.isArray(remoteData.participants)
      ? remoteData.participants
      : prev.participants,
    expenses: Array.isArray(remoteData.expenses) ? remoteData.expenses : [],
  };
};

const getNormalizedPayers = (exp) => {
  if (Array.isArray(exp.payers) && exp.payers.length > 0) {
    return exp.payers
      .map((item) => ({
        participantId: item.participantId,
        amount: Number(item.amount || 0),
      }))
      .filter((item) => item.participantId && item.amount > 0);
  }
  if (exp.payerId) {
    return [{ participantId: exp.payerId, amount: Number(exp.amount || 0) }];
  }
  return [];
};

const createLogEntry = (text) => ({
  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  text,
  time: formatTimeAR(),
});

export default function App() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return DEFAULT_STATE;
      const parsed = JSON.parse(saved);
      const mode = parsed.mode === 'general' ? 'general' : 'asado';
      const activeTab =
        mode === 'general' && parsed.activeTab === 'calc'
          ? 'expenses'
          : parsed.activeTab || (mode === 'general' ? 'expenses' : 'calc');

      const inferredSelected =
        typeof parsed.hasSelectedMode === 'boolean'
          ? parsed.hasSelectedMode
          : Boolean(
              (Array.isArray(parsed.participants) && parsed.participants.length > 0) ||
                (Array.isArray(parsed.expenses) && parsed.expenses.length > 0) ||
                parsed.isCustomTitle
            );

      return {
        ...DEFAULT_STATE,
        ...parsed,
        hasSelectedMode: inferredSelected,
        mode,
        activeTab,
        eventTitle: parsed.eventTitle || DEFAULT_TITLES[mode],
        isCustomTitle: Boolean(parsed.isCustomTitle),
        roundTo100: Boolean(parsed.roundTo100),
        isClosed: Boolean(parsed.isClosed),
        paidTransfers:
          parsed.paidTransfers && typeof parsed.paidTransfers === 'object'
            ? parsed.paidTransfers
            : {},
        activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
        calc: {
          ...DEFAULT_STATE.calc,
          ...(parsed.calc || {}),
          options: normalizeCalcOptions(parsed.calc?.options),
          checkedItems: parsed.calc?.checkedItems || {},
          assignedItems: parsed.calc?.assignedItems || {},
        },
        participants: Array.isArray(parsed.participants) ? parsed.participants : [],
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      };
    } catch {
      return DEFAULT_STATE;
    }
  });

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Estado de Sala en Vivo (Supabase Realtime)
  const [roomId, setRoomId] = useState(() => getRoomFromURL());
  const [roomStatus, setRoomStatus] = useState('idle'); // 'idle' | 'connecting' | 'connected' | 'syncing' | 'error'
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const isRemoteUpdateRef = useRef(false);
  const isRoomHydratedRef = useRef(false);
  const syncTimeoutRef = useRef(null);

  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);
  const [deletedBackup, setDeletedBackup] = useState(null);
  const [showLogPanel, setShowLogPanel] = useState(false);

  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [showSaveHistoryModal, setShowSaveHistoryModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyTitle, setHistoryTitle] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);

  // Despliegue opcional por persona en Resumen de Saldos
  const [expandedBalanceIds, setExpandedBalanceIds] = useState({});

  // Poka-Yoke: confirmación de outlier ("dedo gordo")
  const [outlierConfirm, setOutlierConfirm] = useState(null);

  // Edición de título de actividad
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(state.eventTitle);

  // Estados locales de formularios (Pestaña Gastos)
  const [newName, setNewName] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [newDrinks, setNewDrinks] = useState(true);
  const [editingParticipantId, setEditingParticipantId] = useState(null);
  const [editAliasValue, setEditAliasValue] = useState('');

  // Formulario de ticket
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseAmountDigits, setExpenseAmountDigits] = useState('');
  const [payerMode, setPayerMode] = useState('single');
  const [expensePayerId, setExpensePayerId] = useState('');
  const [multiPayerDigits, setMultiPayerDigits] = useState({});

  const [expenseType, setExpenseType] = useState('general');
  const [customParticipantIds, setCustomParticipantIds] = useState([]);
  const [customSplitMode, setCustomSplitMode] = useState('equal');
  const [exactAmountsDigits, setExactAmountsDigits] = useState({});
  const [editingExpenseId, setEditingExpenseId] = useState(null);

  const expenseFormRef = useRef(null);
  const amountInputRef = useRef(null);

  const hasDrinkers = useMemo(
    () => state.participants.some((p) => p.drinksAlcohol),
    [state.participants]
  );

  const isBatchNamesInput = useMemo(() => {
    const parts = newName
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length > 1;
  }, [newName]);

  const showToast = (message, tone = 'success', duration = 2400, withUndo = false) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    if (!withUndo) setDeletedBackup(null);
    setToast({ message, tone, withUndo });
    toastTimeoutRef.current = setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
      if (withUndo) setDeletedBackup(null);
    }, duration);
  };

  // ==================== CONEXIÓN Y REALTIME SUPABASE ====================
  useEffect(() => {
    if (!roomId) {
      setRoomStatus('idle');
      isRoomHydratedRef.current = false;
      return;
    }

    let cancelled = false;
    isRoomHydratedRef.current = false;
    setRoomStatus('connecting');

    const initAndSubscribe = async () => {
      try {
        const { data, error } = await supabase
          .from('juntadas')
          .select('data')
          .eq('id', roomId)
          .maybeSingle();

        if (cancelled) return;
        if (error) throw error;

        if (data?.data) {
          isRemoteUpdateRef.current = true;
          setState((prev) => mergeRemoteData(prev, data.data));
          setTitleDraft(data.data.eventTitle || DEFAULT_TITLES[data.data.mode || 'asado']);
        } else {
          const payload = extractSyncableData(state);
          const { error: insertErr } = await supabase.from('juntadas').upsert({
            id: roomId,
            data: payload,
            updated_at: new Date().toISOString(),
          });
          if (insertErr) throw insertErr;
        }

        if (!cancelled) {
          isRoomHydratedRef.current = true;
          setRoomStatus('connected');
        }
      } catch (err) {
        console.error('Error conectando sala:', err);
        if (!cancelled) {
          setRoomStatus('error');
          showToast('Error al conectar con la sala en vivo', 'error');
        }
      }
    };

    initAndSubscribe();

    const channel = supabase
      .channel(`sala-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'juntadas',
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const incoming = payload.new?.data;
          if (!incoming) return;
          isRemoteUpdateRef.current = true;
          setState((prev) => mergeRemoteData(prev, incoming));
          setTitleDraft((prevDraft) => incoming.eventTitle || prevDraft);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' && isRoomHydratedRef.current) {
          setRoomStatus('connected');
        }
      });

    return () => {
      cancelled = true;
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    if (!roomId) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignorar si el almacenamiento está lleno o bloqueado
      }
      return;
    }

    if (!isRoomHydratedRef.current) return;

    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    setRoomStatus('syncing');

    syncTimeoutRef.current = setTimeout(async () => {
      try {
        const { error } = await supabase.from('juntadas').upsert({
          id: roomId,
          data: extractSyncableData(state),
          updated_at: new Date().toISOString(),
        });
        if (error) throw error;
        setRoomStatus('connected');
      } catch (err) {
        console.error('Error sincronizando sala:', err);
        setRoomStatus('error');
      }
    }, 320);

    return () => {
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current);
    };
  }, [
    roomId,
    state.hasSelectedMode,
    state.mode,
    state.eventTitle,
    state.isCustomTitle,
    state.roundTo100,
    state.isClosed,
    state.paidTransfers,
    state.activityLog,
    state.calc,
    state.participants,
    state.expenses,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignorar si el almacenamiento está lleno o bloqueado
    }
  }, [history]);

  useEffect(() => {
    if (state.participants.length > 0) {
      const exists = state.participants.some((p) => p.id === expensePayerId);
      if (!exists) {
        setExpensePayerId(state.participants[0].id);
      }
    } else {
      setExpensePayerId('');
    }
  }, [state.participants, expensePayerId]);

  useEffect(() => {
    if ((!hasDrinkers || state.mode === 'general') && expenseType === 'alcohol') {
      setExpenseType('general');
    }
  }, [hasDrinkers, state.mode, expenseType]);

  useEffect(() => {
    const validIds = new Set(state.participants.map((p) => p.id));
    setCustomParticipantIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [state.participants]);

  // Si se bloquea la sala, cancelar cualquier edición activa
  useEffect(() => {
    if (state.isClosed) {
      if (editingExpenseId) cancelEditExpense();
      if (editingParticipantId) {
        setEditingParticipantId(null);
        setEditAliasValue('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isClosed]);

  const copyToClipboard = async (text, feedback = '¡Copiado al portapapeles!', duration = 2400) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(feedback, 'success', duration);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast(feedback, 'success', duration);
    }
  };

  // ==================== SELECCIÓN INICIAL DE MODO ====================
  const handleChooseInitialMode = (chosenMode) => {
    const nextMode = chosenMode === 'general' ? 'general' : 'asado';
    const nextTitle = DEFAULT_TITLES[nextMode];
    setState((prev) => ({
      ...prev,
      hasSelectedMode: true,
      mode: nextMode,
      eventTitle: nextTitle,
      isCustomTitle: false,
      activeTab: nextMode === 'general' ? 'expenses' : 'calc',
    }));
    setTitleDraft(nextTitle);
  };

  // ==================== ACCIONES DE SALA EN VIVO ====================
  const getRoomShareURL = (code = roomId) => {
    try {
      const url = new URL(window.location.origin + window.location.pathname);
      if (code) url.searchParams.set('sala', code);
      return url.toString();
    } catch {
      return `https://nomerobesraton.vercel.app/?sala=${code}`;
    }
  };

  const handleCreateRoom = async () => {
    setRoomStatus('connecting');
    try {
      let targetCode = generateRoomCode();
      // Verificación rápida anti-colisión
      const { data: existing } = await supabase
        .from('juntadas')
        .select('id')
        .eq('id', targetCode)
        .maybeSingle();

      if (existing) {
        targetCode = generateRoomCode();
      }

      const initialLog = [
        createLogEntry(`Se creó la sala compartida ${targetCode}`),
        ...(state.activityLog || []),
      ].slice(0, 60);

      const nextPayload = extractSyncableData({
        ...state,
        activityLog: initialLog,
      });

      const { error } = await supabase.from('juntadas').upsert({
        id: targetCode,
        data: nextPayload,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;

      setState((prev) => ({
        ...prev,
        hasSelectedMode: true,
        activityLog: initialLog,
      }));
      setRoomInURL(targetCode);
      setRoomId(targetCode);
      setShowRoomModal(false);
      const shareUrl = getRoomShareURL(targetCode);
      copyToClipboard(shareUrl, `¡Sala ${targetCode} creada y link copiado!`);
    } catch (err) {
      console.error('Error creando sala:', err);
      setRoomStatus('error');
      showToast('No se pudo crear la sala. Revisá tu conexión.', 'error');
    }
  };

  const handleJoinRoom = (e) => {
    e.preventDefault();
    const cleaned = sanitizeRoomCode(joinCodeInput);

    if (!cleaned || cleaned.length < 3) {
      showToast('Ingresá un código de sala válido', 'error');
      return;
    }

    setState((prev) => ({ ...prev, hasSelectedMode: true }));
    setRoomInURL(cleaned);
    setRoomId(cleaned);
    setJoinCodeInput('');
    setShowRoomModal(false);
    showToast(`Conectando a sala ${cleaned}...`);
  };

  const handleLeaveRoom = () => {
    setRoomInURL('');
    setRoomId('');
    setRoomStatus('idle');
    setShowRoomModal(false);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setState((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Mantener estado actual si no hay local
    }
    showToast('Saliste de la sala compartida');
  };

  // ==================== TÍTULO DE ACTIVIDAD ====================
  const startEditingTitle = () => {
    setTitleDraft(state.eventTitle);
    setIsEditingTitle(true);
  };

  const saveTitle = (e) => {
    if (e) e.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setState((prev) => ({
        ...prev,
        eventTitle: DEFAULT_TITLES[prev.mode],
        isCustomTitle: false,
      }));
      setTitleDraft(DEFAULT_TITLES[state.mode]);
    } else {
      const isDefault =
        trimmed === DEFAULT_TITLES.asado || trimmed === DEFAULT_TITLES.general;
      setState((prev) => ({
        ...prev,
        eventTitle: trimmed,
        isCustomTitle: !isDefault,
      }));
    }
    setIsEditingTitle(false);
  };

  // ==================== LÓGICA PESTAÑA 1: CALCULADORA (MODO ASADO) ====================
  const shoppingList = useMemo(() => {
    const { adultsNormal, adultsBig, kids, options } = state.calc;
    const totalAdults = adultsNormal + adultsBig;
    const totalPeople = totalAdults + kids;

    if (totalPeople === 0) return [];

    const items = [];

    const carneKg = roundQty(adultsNormal * 0.45 + adultsBig * 0.65 + kids * 0.25, 1);
    items.push({
      id: 'carne',
      category: 'Carnicería',
      shortName: 'Carnicería',
      expenseType: 'general',
      label: 'Carne (asado / vacío / cortes)',
      qtyText: `${carneKg} kg`,
      emoji: '🥩',
    });

    let achurasKg = 0;
    if (options.achuras) {
      const chorizos = Math.ceil(adultsNormal * 1 + adultsBig * 1.5 + kids * 0.5);
      const morcillas = Math.max(1, Math.ceil(totalAdults * 0.5 + kids * 0.25));
      achurasKg = chorizos * 0.12 + morcillas * 0.12;
      items.push({
        id: 'chorizos',
        category: 'Carnicería',
        shortName: 'Chorizos',
        expenseType: 'general',
        label: 'Chorizos',
        qtyText: `${chorizos} u.`,
        emoji: '🌭',
      });
      items.push({
        id: 'morcillas',
        category: 'Carnicería',
        shortName: 'Morcillas',
        expenseType: 'general',
        label: 'Morcillas',
        qtyText: `${morcillas} u.`,
        emoji: '🔥',
      });
    }

    const totalParrillaKg = carneKg + achurasKg;
    const carbonKg = Math.max(4, Math.ceil(totalParrillaKg * 1.15));
    items.push({
      id: 'carbon',
      category: 'Fuego',
      shortName: 'Carbón',
      expenseType: 'general',
      label: 'Carbón (o leña equivalente)',
      qtyText: `${carbonKg} kg`,
      emoji: '🪵',
    });

    if (options.pan) {
      const panKg = roundQty(Math.max(0.5, totalAdults * 0.18 + kids * 0.1), 1);
      items.push({
        id: 'pan',
        category: 'Panadería',
        shortName: 'Pan',
        expenseType: 'general',
        label: 'Pan (miñón / flautita)',
        qtyText: `${panKg} kg`,
        emoji: '🥖',
      });
    }

    if (options.ensalada) {
      const ensaladaKg = roundQty(Math.max(0.5, totalAdults * 0.22 + kids * 0.12), 1);
      items.push({
        id: 'ensalada',
        category: 'Verdulería',
        shortName: 'Ensalada',
        expenseType: 'general',
        label: 'Ensalada (tomate, lechuga, cebolla)',
        qtyText: `${ensaladaKg} kg`,
        emoji: '🥗',
      });
    }

    if (options.papasFritas) {
      const papasKg = roundQty(Math.max(0.5, totalAdults * 0.2 + kids * 0.12), 1);
      items.push({
        id: 'papas-fritas',
        category: 'Guarnición',
        shortName: 'Papas fritas',
        expenseType: 'general',
        label: 'Papas fritas (congeladas / papa)',
        qtyText: `${papasKg} kg`,
        emoji: '🍟',
      });
    }

    if (options.alcohol && totalAdults > 0) {
      const cervezaL = roundQty(adultsNormal * 0.8 + adultsBig * 1.2, 1);
      const fernetBottles = Math.max(1, Math.ceil(totalAdults / 6));
      const cocaFernetL = roundQty(fernetBottles * 2.25, 2);
      items.push({
        id: 'cerveza',
        category: 'Alcohol',
        shortName: 'Cerveza',
        expenseType: 'alcohol',
        label: 'Cerveza (latas o porrón)',
        qtyText: `${cervezaL} L`,
        emoji: '🍺',
      });
      items.push({
        id: 'fernet',
        category: 'Alcohol',
        shortName: 'Fernet',
        expenseType: 'alcohol',
        label: 'Fernet (botella 750ml)',
        qtyText: `${fernetBottles} u.`,
        emoji: '🥃',
      });
      items.push({
        id: 'coca-fernet',
        category: 'Alcohol',
        shortName: 'Coca-Cola (fernet)',
        expenseType: 'alcohol',
        label: 'Coca-Cola para el fernet',
        qtyText: `${cocaFernetL} L`,
        emoji: '🥤',
      });
    }

    if (options.gaseosas) {
      const sinAlcoholL = roundQty(
        options.alcohol
          ? totalAdults * 0.5 + kids * 0.75
          : totalAdults * 1.0 + kids * 0.75,
        1
      );
      items.push({
        id: 'gaseosas',
        category: 'Bebidas s/ alcohol',
        shortName: 'Gaseosas / Agua',
        expenseType: 'general',
        label: 'Gaseosas y agua',
        qtyText: `${sinAlcoholL} L`,
        emoji: '💧',
      });
    }

    if (options.hielo) {
      const bolsasHielo = Math.max(1, Math.ceil(totalPeople / 4));
      items.push({
        id: 'hielo',
        category: 'Extras',
        shortName: 'Hielo',
        expenseType: 'general',
        label: 'Hielo (bolsas de 3 kg)',
        qtyText: `${bolsasHielo} ${bolsasHielo === 1 ? 'bolsa' : 'bolsas'}`,
        emoji: '🧊',
      });
    }

    return items;
  }, [state.calc]);

  const assignedShoppingReminders = useMemo(() => {
    if (state.mode !== 'asado') return [];
    const assignedMap = state.calc.assignedItems || {};
    const validParticipantMap = new Map(state.participants.map((p) => [p.id, p]));

    return shoppingList
      .filter((item) => {
        const pid = assignedMap[item.id];
        return pid && validParticipantMap.has(pid);
      })
      .map((item) => {
        const person = validParticipantMap.get(assignedMap[item.id]);
        const alreadyLoaded = state.expenses.some((exp) =>
          exp.description.toLowerCase().includes(item.shortName.toLowerCase())
        );
        return {
          ...item,
          assigneeId: person.id,
          assigneeName: person.name,
          alreadyLoaded,
        };
      });
  }, [state.mode, state.calc.assignedItems, shoppingList, state.participants, state.expenses]);

  const updateCount = (field, delta) => {
    setState((prev) => ({
      ...prev,
      calc: {
        ...prev.calc,
        [field]: Math.max(0, prev.calc[field] + delta),
      },
    }));
  };

  const toggleCalcOption = (key) => {
    setState((prev) => ({
      ...prev,
      calc: {
        ...prev.calc,
        options: {
          ...prev.calc.options,
          [key]: !prev.calc.options[key],
        },
      },
    }));
  };

  const toggleCheckedItem = (itemId) => {
    setState((prev) => ({
      ...prev,
      calc: {
        ...prev.calc,
        checkedItems: {
          ...prev.calc.checkedItems,
          [itemId]: !prev.calc.checkedItems[itemId],
        },
      },
    }));
  };

  const assignShoppingItem = (itemId, participantId) => {
    setState((prev) => {
      const nextAssigned = { ...(prev.calc.assignedItems || {}) };
      if (!participantId) {
        delete nextAssigned[itemId];
      } else {
        nextAssigned[itemId] = participantId;
      }
      return {
        ...prev,
        calc: {
          ...prev.calc,
          assignedItems: nextAssigned,
        },
      };
    });
  };

  const copyShoppingListWhatsApp = () => {
    const { adultsNormal, adultsBig, kids, checkedItems, assignedItems } = state.calc;
    const total = adultsNormal + adultsBig + kids;
    if (total === 0) {
      showToast('Agregá al menos 1 comensal', 'error');
      return;
    }

    const participantMap = new Map(state.participants.map((p) => [p.id, p.name]));

    const lines = [
      `🐭 *no me robes ratón — ${state.eventTitle} (Lista de compras)*`,
      `👥 Somos *${total}* (${adultsNormal} normales, ${adultsBig} buen comer, ${kids} niños)`,
      '',
      ...shoppingList.map((item) => {
        const done = checkedItems[item.id] ? '✅' : '⬜';
        const assigneeName = assignedItems?.[item.id]
          ? participantMap.get(assignedItems[item.id])
          : '';
        const ownerTag = assigneeName ? ` _(Compra: ${assigneeName})_` : '';
        return `${done} ${item.emoji} *${item.qtyText}* — ${item.label}${ownerTag}`;
      }),
      '',
      '🔥 ¡Avísenme quién compra qué y carguen los tickets!',
    ];

    if (roomId) {
      lines.push('', `📲 Cargá tus gastos en vivo acá: ${getRoomShareURL(roomId)}`);
    }

    copyToClipboard(lines.join('\n'), '¡Lista copiada para WhatsApp!');
  };

  // ==================== LÓGICA PESTAÑA 2: GASTOS ====================
  const formattedAmountDisplay = useMemo(
    () => formatDigitsES(expenseAmountDigits),
    [expenseAmountDigits]
  );

  const multiPayersSum = useMemo(() => {
    return state.participants.reduce(
      (sum, p) => sum + Number(multiPayerDigits[p.id] || 0),
      0
    );
  }, [state.participants, multiPayerDigits]);

  const exactAmountsSum = useMemo(() => {
    return state.participants.reduce(
      (sum, p) => sum + Number(exactAmountsDigits[p.id] || 0),
      0
    );
  }, [state.participants, exactAmountsDigits]);

  const handleApplySmedChip = (chip) => {
    if (state.isClosed) return;
    setExpenseDesc(chip.label);
    if (chip.type === 'alcohol' && hasDrinkers) {
      setExpenseType('alcohol');
    } else {
      setExpenseType('general');
    }
    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 30);
  };

  const handlePrefillFromAssignedItem = (reminder) => {
    if (state.isClosed) return;
    setEditingExpenseId(null);
    setExpenseDesc(reminder.shortName);
    setPayerMode('single');
    setMultiPayerDigits({});
    setExpensePayerId(reminder.assigneeId);
    if (reminder.expenseType === 'alcohol' && hasDrinkers) {
      setExpenseType('alcohol');
    } else {
      setExpenseType('general');
    }
    expenseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      amountInputRef.current?.focus();
    }, 150);
  };

  const handleAmountChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
    const cleaned = digits.replace(/^0+/, '');
    setExpenseAmountDigits(cleaned);
  };

  const handleMultiplyThousand = () => {
    if (!expenseAmountDigits) {
      showToast('Escribí un número primero', 'error');
      return;
    }
    const next = String(Number(expenseAmountDigits) * 1000).slice(0, 11);
    setExpenseAmountDigits(next);
  };

  const handleMultiPayerAmountChange = (participantId, rawValue) => {
    const digits = rawValue.replace(/\D/g, '').slice(0, 11);
    const cleaned = digits.replace(/^0+/, '');
    setMultiPayerDigits((prev) => ({
      ...prev,
      [participantId]: cleaned,
    }));
  };

  const handleSplitPayersEqually = () => {
    const total = Number(expenseAmountDigits);
    if (!total || total <= 0) {
      showToast('Escribí primero el monto total del ticket', 'error');
      return;
    }
    const activeIds = state.participants
      .filter((p) => Number(multiPayerDigits[p.id] || 0) > 0)
      .map((p) => p.id);

    const targets =
      activeIds.length >= 2
        ? activeIds
        : state.participants.map((p) => p.id);

    if (targets.length === 0) return;

    const base = Math.floor(total / targets.length);
    const remainder = total - base * targets.length;
    const next = {};
    targets.forEach((id, idx) => {
      next[id] = String(base + (idx === 0 ? remainder : 0));
    });
    setMultiPayerDigits(next);
  };

  const handleExactAmountChange = (participantId, rawValue) => {
    const digits = rawValue.replace(/\D/g, '').slice(0, 11);
    const cleaned = digits.replace(/^0+/, '');
    setExactAmountsDigits((prev) => ({
      ...prev,
      [participantId]: cleaned,
    }));
  };

  const handleSelectExpenseType = (nextType) => {
    if (nextType === 'alcohol' && !hasDrinkers) {
      showToast('Marcá al menos 1 persona que tome alcohol', 'error');
      return;
    }
    if (nextType === 'custom' && expenseType !== 'custom') {
      if (customParticipantIds.length === 0) {
        setCustomParticipantIds(state.participants.map((p) => p.id));
      }
    }
    setExpenseType(nextType);
  };

  const toggleCustomParticipant = (id) => {
    setCustomParticipantIds((prev) =>
      prev.includes(id) ? prev.filter((pid) => pid !== id) : [...prev, id]
    );
  };

  const handleAddParticipant = (e) => {
    e.preventDefault();
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }

    const rawNames = newName
      .split(/[\n,;]+/)
      .map((s) => s.trim().slice(0, MAX_PARTICIPANT_NAME_LEN).trim())
      .filter(Boolean);

    if (rawNames.length === 0) {
      showToast('Escribí al menos un nombre', 'error');
      return;
    }

    const existingLower = new Set(
      state.participants.map((p) => p.name.toLowerCase())
    );
    const addedPeople = [];
    let skippedCount = 0;

    rawNames.forEach((candidate, idx) => {
      const lower = candidate.toLowerCase();
      if (existingLower.has(lower)) {
        skippedCount++;
        return;
      }
      existingLower.add(lower);
      addedPeople.push({
        id: `p-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: candidate,
        drinksAlcohol: state.mode === 'asado' ? newDrinks : false,
        alias: rawNames.length === 1 ? newAlias.trim() : '',
      });
    });

    if (addedPeople.length === 0) {
      showToast(
        rawNames.length === 1
          ? 'Ya existe un participante con ese nombre'
          : 'Todos esos nombres ya estaban cargados',
        'error'
      );
      return;
    }

    const logEntries = [];
    if (addedPeople.length === 1) {
      logEntries.push(createLogEntry(`Se sumó ${addedPeople[0].name} al grupo`));
      if (addedPeople[0].alias) {
        logEntries.push(
          createLogEntry(`Se cargó el alias de ${addedPeople[0].name}`)
        );
      }
    } else {
      logEntries.push(
        createLogEntry(
          `Se sumaron ${addedPeople.map((p) => p.name).join(', ')} al grupo`
        )
      );
    }

    setState((prev) => ({
      ...prev,
      participants: [...prev.participants, ...addedPeople],
      activityLog: [...logEntries, ...(prev.activityLog || [])].slice(0, 60),
    }));

    if (expenseType === 'custom' && customSplitMode === 'equal') {
      setCustomParticipantIds((prev) => [
        ...prev,
        ...addedPeople.map((p) => p.id),
      ]);
    }

    setNewName('');
    setNewAlias('');
    setNewDrinks(true);

    if (addedPeople.length === 1) {
      showToast(`${addedPeople[0].name} sumado a la juntada`);
    } else {
      const extra = skippedCount > 0 ? ` (${skippedCount} repetidos omitidos)` : '';
      showToast(`¡${addedPeople.length} participantes sumados!${extra}`);
    }
  };

  const toggleParticipantAlcohol = (id) => {
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }
    setState((prev) => {
      const target = prev.participants.find((p) => p.id === id);
      const nextDrinks = !target?.drinksAlcohol;
      return {
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === id ? { ...p, drinksAlcohol: nextDrinks } : p
        ),
        activityLog: target
          ? [
              createLogEntry(
                `${target.name} marcado como "${nextDrinks ? 'Toma alcohol' : 'No toma alcohol'}"`
              ),
              ...(prev.activityLog || []),
            ].slice(0, 60)
          : prev.activityLog,
      };
    });
  };

  const saveParticipantAlias = (id) => {
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }
    const target = state.participants.find((p) => p.id === id);
    const nextAlias = editAliasValue.trim();
    const prevAlias = (target?.alias || '').trim();

    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id ? { ...p, alias: nextAlias } : p
      ),
      activityLog:
        target && nextAlias !== prevAlias
          ? [
              createLogEntry(
                nextAlias
                  ? prevAlias
                    ? `Se actualizó el alias de ${target.name}`
                    : `Se agregó el alias de ${target.name}`
                  : `Se borró el alias de ${target.name}`
              ),
              ...(prev.activityLog || []),
            ].slice(0, 60)
          : prev.activityLog,
    }));
    setEditingParticipantId(null);
    setEditAliasValue('');
    showToast('Alias actualizado');
  };

  const removeParticipant = (id) => {
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }
    const isPayer = state.expenses.some((exp) =>
      getNormalizedPayers(exp).some((py) => py.participantId === id)
    );
    const hasExactShare = state.expenses.some(
      (exp) =>
        exp.type === 'custom' &&
        exp.splitMode === 'exact' &&
        Number(exp.exactAmounts?.[id] || 0) > 0
    );

    if (isPayer || hasExactShare) {
      showToast('Borrá o editá sus gastos antes de eliminarlo', 'error');
      return;
    }

    const removedPerson = state.participants.find((p) => p.id === id);

    setState((prev) => {
      const nextAssigned = { ...(prev.calc.assignedItems || {}) };
      Object.keys(nextAssigned).forEach((k) => {
        if (nextAssigned[k] === id) delete nextAssigned[k];
      });
      return {
        ...prev,
        calc: {
          ...prev.calc,
          assignedItems: nextAssigned,
        },
        participants: prev.participants.filter((p) => p.id !== id),
        expenses: prev.expenses.map((exp) =>
          exp.type === 'custom' && Array.isArray(exp.participantIds)
            ? {
                ...exp,
                participantIds: exp.participantIds.filter((pid) => pid !== id),
              }
            : exp
        ),
        activityLog: removedPerson
          ? [
              createLogEntry(`Se eliminó a ${removedPerson.name} del grupo`),
              ...(prev.activityLog || []),
            ].slice(0, 60)
          : prev.activityLog,
      };
    });
  };

  const commitExpensePayload = (payload, payerLabelForLog) => {
    if (editingExpenseId) {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((exp) =>
          exp.id === editingExpenseId ? { ...exp, ...payload } : exp
        ),
        activityLog: [
          createLogEntry(
            `Editó "${payload.description}" (${formatARS(payload.amount)} • ${payerLabelForLog})`
          ),
          ...(prev.activityLog || []),
        ].slice(0, 60),
      }));
      setEditingExpenseId(null);
      showToast('Gasto actualizado');
    } else {
      const newExp = {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...payload,
      };
      setState((prev) => ({
        ...prev,
        expenses: [newExp, ...prev.expenses],
        activityLog: [
          createLogEntry(
            `${payerLabelForLog} cargó "${payload.description}" (${formatARS(payload.amount)})`
          ),
          ...(prev.activityLog || []),
        ].slice(0, 60),
      }));
      showToast('Ticket guardado');
    }

    setExpenseDesc('');
    setExpenseAmountDigits('');
    setPayerMode('single');
    setMultiPayerDigits({});
    setExpenseType('general');
    setCustomSplitMode('equal');
    setCustomParticipantIds([]);
    setExactAmountsDigits({});
  };

  const handleSaveExpense = (e) => {
    e.preventDefault();
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }
    const desc = expenseDesc.trim();
    let cleanAmount = Number(expenseAmountDigits);

    if (!desc) {
      showToast('Falta la descripción del gasto', 'error');
      return;
    }
    if (state.participants.length === 0) {
      showToast('Agregá al menos un participante arriba primero', 'error');
      return;
    }
    if (expenseType === 'alcohol' && !hasDrinkers) {
      showToast('Nadie está marcado como "Toma alcohol"', 'error');
      return;
    }

    if (!cleanAmount) {
      if (payerMode === 'multiple' && multiPayersSum > 0) {
        cleanAmount = multiPayersSum;
      } else if (
        expenseType === 'custom' &&
        customSplitMode === 'exact' &&
        exactAmountsSum > 0
      ) {
        cleanAmount = exactAmountsSum;
      }
    }

    if (!cleanAmount || cleanAmount <= 0) {
      showToast('Ingresá un monto válido mayor a 0', 'error');
      return;
    }

    let payersList = [];
    let primaryPayerId = expensePayerId;

    if (payerMode === 'multiple') {
      if (multiPayersSum <= 0) {
        showToast('Ingresá cuánto puso cada pagador', 'error');
        return;
      }
      if (Math.round(cleanAmount) !== Math.round(multiPayersSum)) {
        showToast(
          `Lo que pusieron (${formatARS(multiPayersSum)}) debe coincidir con ${formatARS(cleanAmount)}`,
          'error'
        );
        return;
      }
      state.participants.forEach((p) => {
        const val = Math.round(Number(multiPayerDigits[p.id] || 0));
        if (val > 0) {
          payersList.push({ participantId: p.id, amount: val });
        }
      });
      primaryPayerId = payersList[0]?.participantId || '';
    } else {
      if (!expensePayerId) {
        showToast('Elegí quién puso la plata', 'error');
        return;
      }
      payersList = [
        { participantId: expensePayerId, amount: Math.round(cleanAmount) },
      ];
    }

    if (expenseType === 'custom' && customSplitMode === 'exact') {
      if (exactAmountsSum <= 0) {
        showToast('Ingresá al menos un monto por persona', 'error');
        return;
      }
      if (Math.round(cleanAmount) !== Math.round(exactAmountsSum)) {
        showToast(
          `La suma por persona (${formatARS(exactAmountsSum)}) debe coincidir con ${formatARS(cleanAmount)}`,
          'error'
        );
        return;
      }
    } else if (expenseType === 'custom' && customParticipantIds.length === 0) {
      showToast('Elegí al menos 1 participante para este ticket', 'error');
      return;
    }

    let customPayload = {};
    if (expenseType === 'custom') {
      if (customSplitMode === 'exact') {
        const cleanExact = {};
        const involvedIds = [];
        state.participants.forEach((p) => {
          const val = Math.round(Number(exactAmountsDigits[p.id] || 0));
          if (val > 0) {
            cleanExact[p.id] = val;
            involvedIds.push(p.id);
          }
        });
        customPayload = {
          splitMode: 'exact',
          exactAmounts: cleanExact,
          participantIds: involvedIds,
        };
      } else {
        customPayload = {
          splitMode: 'equal',
          participantIds: customParticipantIds,
        };
      }
    }

    const roundedAmount = Math.round(cleanAmount);
    const payload = {
      description: desc,
      amount: roundedAmount,
      payerId: primaryPayerId,
      payers: payersList,
      type: expenseType,
      ...customPayload,
    };

    const payerLabelForLog =
      payersList.length > 1
        ? 'varios'
        : state.participants.find((p) => p.id === primaryPayerId)?.name || 'alguien';

    const otherExpenses = editingExpenseId
      ? state.expenses.filter((exp) => exp.id !== editingExpenseId)
      : state.expenses;

    let isOutlier = false;
    let avgAmount = 0;

    if (otherExpenses.length > 0) {
      avgAmount =
        otherExpenses.reduce((acc, exp) => acc + exp.amount, 0) /
        otherExpenses.length;
      if (roundedAmount > avgAmount * 3.5 && roundedAmount >= 20000) {
        isOutlier = true;
      }
    } else if (roundedAmount > 250000) {
      isOutlier = true;
    }

    if (isOutlier) {
      setOutlierConfirm({
        desc,
        amount: roundedAmount,
        avg: avgAmount,
        onConfirm: () => {
          setOutlierConfirm(null);
          commitExpensePayload(payload, payerLabelForLog);
        },
      });
      return;
    }

    commitExpensePayload(payload, payerLabelForLog);
  };

  const startEditExpense = (exp) => {
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }
    setEditingExpenseId(exp.id);
    setExpenseDesc(exp.description);
    setExpenseAmountDigits(String(Math.round(exp.amount)));

    const normalizedPayers = getNormalizedPayers(exp);
    if (normalizedPayers.length > 1) {
      setPayerMode('multiple');
      const nextMulti = {};
      normalizedPayers.forEach((py) => {
        nextMulti[py.participantId] = String(Math.round(py.amount));
      });
      setMultiPayerDigits(nextMulti);
      setExpensePayerId(normalizedPayers[0].participantId);
    } else {
      setPayerMode('single');
      setMultiPayerDigits({});
      setExpensePayerId(normalizedPayers[0]?.participantId || exp.payerId || '');
    }

    if (exp.type === 'alcohol' && (!hasDrinkers || state.mode === 'general')) {
      setExpenseType('general');
      setCustomSplitMode('equal');
      setCustomParticipantIds([]);
      setExactAmountsDigits({});
    } else {
      setExpenseType(exp.type);
      if (exp.type === 'custom') {
        const validIds = state.participants.map((p) => p.id);
        if (exp.splitMode === 'exact' && exp.exactAmounts) {
          setCustomSplitMode('exact');
          const nextExact = {};
          validIds.forEach((id) => {
            const val = Number(exp.exactAmounts[id] || 0);
            if (val > 0) nextExact[id] = String(Math.round(val));
          });
          setExactAmountsDigits(nextExact);
          setCustomParticipantIds(validIds);
        } else {
          setCustomSplitMode('equal');
          setExactAmountsDigits({});
          const initial = Array.isArray(exp.participantIds)
            ? exp.participantIds.filter((id) => validIds.includes(id))
            : validIds;
          setCustomParticipantIds(initial.length > 0 ? initial : validIds);
        }
      } else {
        setCustomSplitMode('equal');
        setCustomParticipantIds([]);
        setExactAmountsDigits({});
      }
    }
    expenseFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancelEditExpense = () => {
    setEditingExpenseId(null);
    setExpenseDesc('');
    setExpenseAmountDigits('');
    setPayerMode('single');
    setMultiPayerDigits({});
    setExpenseType('general');
    setCustomSplitMode('equal');
    setCustomParticipantIds([]);
    setExactAmountsDigits({});
  };

  const removeExpense = (id) => {
    if (state.isClosed) {
      showToast('Las cuentas están cerradas. Reabrilas para editar.', 'error');
      return;
    }
    const index = state.expenses.findIndex((exp) => exp.id === id);
    if (index === -1) return;
    const removedExp = state.expenses[index];

    if (editingExpenseId === id) cancelEditExpense();

    setDeletedBackup({ expense: removedExp, index });
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((exp) => exp.id !== id),
      activityLog: [
        createLogEntry(
          `Eliminó "${removedExp.description}" (${formatARS(removedExp.amount)})`
        ),
        ...(prev.activityLog || []),
      ].slice(0, 60),
    }));
    showToast(`Eliminado "${removedExp.description}"`, 'error', 5000, true);
  };

  const handleUndoDelete = () => {
    if (!deletedBackup?.expense) return;
    const { expense, index } = deletedBackup;
    setState((prev) => {
      if (prev.expenses.some((e) => e.id === expense.id)) return prev;
      const next = [...prev.expenses];
      const safeIndex = Math.min(Math.max(0, index), next.length);
      next.splice(safeIndex, 0, expense);
      return {
        ...prev,
        expenses: next,
        activityLog: [
          createLogEntry(
            `Restauró "${expense.description}" (${formatARS(expense.amount)})`
          ),
          ...(prev.activityLog || []),
        ].slice(0, 60),
      };
    });
    setDeletedBackup(null);
    showToast('Ticket restaurado');
  };

  // ==================== LÓGICA PESTAÑA 3: CUENTAS CLARAS ====================
  const settlement = useMemo(() => {
    const participants = state.participants;
    const expenses = state.expenses;
    const n = participants.length;

    const totalSpent = expenses.reduce((acc, e) => acc + e.amount, 0);
    const totalGeneral = expenses
      .filter((e) => e.type === 'general')
      .reduce((acc, e) => acc + e.amount, 0);
    const totalAlcohol = expenses
      .filter((e) => e.type === 'alcohol')
      .reduce((acc, e) => acc + e.amount, 0);
    const totalCustom = expenses
      .filter((e) => e.type === 'custom')
      .reduce((acc, e) => acc + e.amount, 0);

    const drinkers = participants.filter((p) => p.drinksAlcohol);
    const drinkersCount = drinkers.length;
    const alcoholWarning = totalAlcohol > 0 && drinkersCount === 0 && n > 0;

    const generalShare = n > 0 ? totalGeneral / n : 0;
    const alcoholShare =
      drinkersCount > 0
        ? totalAlcohol / drinkersCount
        : alcoholWarning
          ? totalAlcohol / n
          : 0;

    const costNoAlcohol = generalShare + (alcoholWarning ? alcoholShare : 0);
    const costWithAlcohol = generalShare + alcoholShare;

    const owesMap = {};
    const paidMap = {};
    const paidItemsMap = {};
    const consumedItemsMap = {};

    participants.forEach((p) => {
      owesMap[p.id] = 0;
      paidMap[p.id] = 0;
      paidItemsMap[p.id] = [];
      consumedItemsMap[p.id] = [];
    });

    expenses.forEach((exp) => {
      const payers = getNormalizedPayers(exp);
      payers.forEach((py) => {
        if (paidMap[py.participantId] !== undefined) {
          paidMap[py.participantId] += py.amount;
          paidItemsMap[py.participantId].push({
            id: exp.id,
            description: exp.description,
            amount: py.amount,
            totalTicket: exp.amount,
            isSharedPay: payers.length > 1,
          });
        }
      });

      if (exp.type === 'general') {
        if (n > 0) {
          const share = exp.amount / n;
          participants.forEach((p) => {
            owesMap[p.id] += share;
            consumedItemsMap[p.id].push({
              id: exp.id,
              description: exp.description,
              amount: share,
              tag: `Todos (1/${n})`,
            });
          });
        }
      } else if (exp.type === 'alcohol') {
        const targets = drinkersCount > 0 ? drinkers : participants;
        if (targets.length > 0) {
          const share = exp.amount / targets.length;
          targets.forEach((p) => {
            owesMap[p.id] += share;
            consumedItemsMap[p.id].push({
              id: exp.id,
              description: exp.description,
              amount: share,
              tag:
                drinkersCount > 0
                  ? `Alcohol (1/${targets.length})`
                  : `Todos (1/${targets.length})`,
            });
          });
        }
      } else if (exp.type === 'custom') {
        if (exp.splitMode === 'exact' && exp.exactAmounts) {
          let assignedSum = 0;
          participants.forEach((p) => {
            const val = Number(exp.exactAmounts[p.id] || 0);
            if (val > 0) {
              owesMap[p.id] += val;
              assignedSum += val;
              consumedItemsMap[p.id].push({
                id: exp.id,
                description: exp.description,
                amount: val,
                tag: 'Monto exacto',
              });
            }
          });
          if (assignedSum === 0 && n > 0) {
            const share = exp.amount / n;
            participants.forEach((p) => {
              owesMap[p.id] += share;
              consumedItemsMap[p.id].push({
                id: exp.id,
                description: exp.description,
                amount: share,
                tag: `Todos (1/${n})`,
              });
            });
          }
        } else {
          const selectedSet = new Set(exp.participantIds || []);
          const validTargets = participants.filter((p) => selectedSet.has(p.id));
          const targets = validTargets.length > 0 ? validTargets : participants;
          if (targets.length > 0) {
            const share = exp.amount / targets.length;
            targets.forEach((p) => {
              owesMap[p.id] += share;
              consumedItemsMap[p.id].push({
                id: exp.id,
                description: exp.description,
                amount: share,
                tag: `Grupo (1/${targets.length})`,
              });
            });
          }
        }
      }
    });

    const balances = participants.map((p) => {
      const paid = paidMap[p.id] || 0;
      const owes = owesMap[p.id] || 0;
      const net = paid - owes;
      const displayNet = state.roundTo100
        ? Math.round(net / 100) * 100
        : Math.round(net);
      return {
        ...p,
        paid,
        owes,
        net,
        displayNet: displayNet === 0 ? 0 : displayNet,
        paidItems: paidItemsMap[p.id] || [],
        consumedItems: consumedItemsMap[p.id] || [],
      };
    });

    const debtors = balances
      .filter((b) => b.net < -0.5)
      .map((b) => ({ ...b, remaining: -b.net }))
      .sort((a, b) => b.remaining - a.remaining);

    const creditors = balances
      .filter((b) => b.net > 0.5)
      .map((b) => ({ ...b, remaining: b.net }))
      .sort((a, b) => b.remaining - a.remaining);

    const transfers = [];
    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
      const debtor = debtors[i];
      const creditor = creditors[j];
      const amount = Math.min(debtor.remaining, creditor.remaining);
      const finalAmount = state.roundTo100
        ? Math.round(amount / 100) * 100
        : Math.round(amount);

      if (finalAmount > 0) {
        transfers.push({
          key: `${debtor.id}->${creditor.id}:${finalAmount}`,
          fromId: debtor.id,
          fromName: debtor.name,
          toId: creditor.id,
          toName: creditor.name,
          toAlias: creditor.alias,
          amount: finalAmount,
        });
      }

      debtor.remaining -= amount;
      creditor.remaining -= amount;

      if (debtor.remaining < 0.5) i++;
      if (creditor.remaining < 0.5) j++;
    }

    return {
      totalSpent,
      totalGeneral,
      totalAlcohol,
      totalCustom,
      costNoAlcohol,
      costWithAlcohol,
      drinkersCount,
      alcoholWarning,
      balances,
      transfers,
    };
  }, [state.participants, state.expenses, state.roundTo100]);

  const paidTransfersCount = useMemo(
    () =>
      settlement.transfers.filter((t) => Boolean(state.paidTransfers?.[t.key]))
        .length,
    [settlement.transfers, state.paidTransfers]
  );

  const unpaidTransfersCount = settlement.transfers.length - paidTransfersCount;
  const isResetBlockedByClosedUnpaid = state.isClosed && unpaidTransfersCount > 0;

  const toggleBalanceDetails = (participantId) => {
    setExpandedBalanceIds((prev) => ({
      ...prev,
      [participantId]: !prev[participantId],
    }));
  };

  const toggleTransferPaid = (transfer) => {
    setState((prev) => {
      const currentlyPaid = Boolean(prev.paidTransfers?.[transfer.key]);
      const nextPaid = !currentlyPaid;
      return {
        ...prev,
        paidTransfers: {
          ...(prev.paidTransfers || {}),
          [transfer.key]: nextPaid,
        },
        activityLog: [
          createLogEntry(
            nextPaid
              ? `Pagado: ${transfer.fromName} → ${transfer.toName} (${formatARS(transfer.amount)})`
              : `Desmarcó pago: ${transfer.fromName} → ${transfer.toName}`
          ),
          ...(prev.activityLog || []),
        ].slice(0, 60),
      };
    });
  };

  const toggleCloseAccounts = () => {
    setState((prev) => {
      const nextClosed = !prev.isClosed;
      return {
        ...prev,
        isClosed: nextClosed,
        activityLog: [
          createLogEntry(
            nextClosed
              ? 'Cerró las cuentas (edición bloqueada)'
              : 'Reabrió las cuentas para editar'
          ),
          ...(prev.activityLog || []),
        ].slice(0, 60),
      };
    });
    showToast(
      !state.isClosed
        ? 'Cuentas cerradas: ya nadie puede modificar gastos'
        : 'Cuentas reabiertas para edición'
    );
  };

  const shareSummaryWhatsApp = () => {
    if (state.participants.length === 0) {
      showToast('No hay participantes cargados', 'error');
      return;
    }

    const titleText = state.eventTitle || DEFAULT_TITLES[state.mode];
    const lines = [
      `🐭 *no me robes ratón — ${titleText}*`,
      '',
      `💰 *Total gastado:* ${formatARS(settlement.totalSpent)}`,
    ];

    if (settlement.totalCustom > 0) {
      lines.push('✂️ _Incluye gastos con división personalizada_');
    } else if (
      state.mode === 'asado' &&
      settlement.drinkersCount > 0 &&
      settlement.totalAlcohol > 0
    ) {
      lines.push(
        `🥩 *Sin alcohol:* ${formatARS(settlement.costNoAlcohol)} c/u`,
        `🍻 *Con alcohol:* ${formatARS(settlement.costWithAlcohol)} c/u`
      );
    } else if (state.participants.length > 0) {
      lines.push(`👤 *Por persona:* ${formatARS(settlement.costNoAlcohol)} c/u`);
    }

    lines.push('', '🧾 *Quién puso qué:*');
    settlement.balances.forEach((b) => {
      if (b.displayNet > 0) {
        lines.push(
          `- ${b.name}: puso ${formatARS(b.paid)} → recibe ${formatARS(b.displayNet)}`
        );
      } else if (b.displayNet < 0) {
        lines.push(
          `- ${b.name}: puso ${formatARS(b.paid)} → paga ${formatARS(Math.abs(b.displayNet))}`
        );
      } else {
        lines.push(`- ${b.name}: puso ${formatARS(b.paid)} → está a mano`);
      }
    });

    lines.push(
      '',
      `💸 *Transferencias para saldar cuentas${state.roundTo100 ? ' (redondeado a $100)' : ''}:*`
    );
    if (settlement.transfers.length === 0) {
      lines.push('✨ ¡Están todos a mano! No hay transferencias pendientes.');
    } else {
      settlement.transfers.forEach((t) => {
        const isPaid = Boolean(state.paidTransfers?.[t.key]);
        const prefix = isPaid ? '✅ [PAGADO]' : '👉';
        const aliasTxt = t.toAlias ? ` (Alias: \`${t.toAlias}\`)` : '';
        lines.push(
          `${prefix} *${t.fromName}* le transfiere *${formatARS(t.amount)}* a *${t.toName}*${aliasTxt}`
        );
      });
    }

    if (roomId) {
      lines.push('', `📲 Link de la sala en vivo: ${getRoomShareURL(roomId)}`);
    }

    copyToClipboard(lines.join('\n'), '¡Resumen copiado para WhatsApp!');
  };

  // ==================== HISTORIAL DE JUNTADAS ====================
  const openSaveHistoryModal = () => {
    if (state.expenses.length === 0) {
      showToast('Cargá al menos un gasto antes de guardar', 'error');
      return;
    }
    setHistoryTitle(state.eventTitle || DEFAULT_TITLES[state.mode]);
    setShowSaveHistoryModal(true);
  };

  const handleSaveToHistory = (e) => {
    e.preventDefault();
    const title = historyTitle.trim() || state.eventTitle || 'Juntada sin título';

    const entry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      mode: state.mode,
      dateISO: new Date().toISOString(),
      totalSpent: settlement.totalSpent,
      roundTo100: state.roundTo100,
      participantsCount: state.participants.length,
      expenses: state.expenses.map((exp) => {
        const payers = getNormalizedPayers(exp);
        const payerLabel =
          payers.length > 1
            ? payers
                .map((py) => {
                  const person = state.participants.find(
                    (p) => p.id === py.participantId
                  );
                  return `${person?.name || '?'} ${formatARS(py.amount)}`;
                })
                .join(' + ')
            : state.participants.find((p) => p.id === payers[0]?.participantId)
                ?.name || 'Desconocido';

        return {
          id: exp.id,
          description: exp.description,
          amount: exp.amount,
          type: exp.type,
          payerName: payerLabel,
        };
      }),
      transfers: settlement.transfers.map((t) => ({
        fromName: t.fromName,
        toName: t.toName,
        toAlias: t.toAlias,
        amount: t.amount,
      })),
    };

    setHistory((prev) => [entry, ...prev]);
    setShowSaveHistoryModal(false);
    setHistoryTitle('');
    showToast(`"${title}" guardada en el historial`);
  };

  const deleteHistoryEntry = (id) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (expandedHistoryId === id) setExpandedHistoryId(null);
    showToast('Juntada eliminada del historial');
  };

  // ==================== REINICIAR JUNTADA ====================
  const openResetModal = () => {
    if (isResetBlockedByClosedUnpaid) {
      showToast(
        `Faltan marcar ${unpaidTransfersCount} ${
          unpaidTransfersCount === 1 ? 'transferencia pagada' : 'transferencias pagadas'
        } antes de reiniciar`,
        'error',
        3200
      );
      return;
    }
    setResetConfirmInput('');
    setShowResetModal(true);
  };

  const confirmReset = () => {
    if (isResetBlockedByClosedUnpaid) return;

    if (roomId && resetConfirmInput.trim().toUpperCase() !== 'BORRAR') {
      showToast('Escribí BORRAR para confirmar el reinicio', 'error');
      return;
    }

    if (roomId) {
      const nextState = {
        ...DEFAULT_STATE,
        hasSelectedMode: true,
        mode: state.mode,
        eventTitle: DEFAULT_TITLES[state.mode],
        isCustomTitle: false,
        activeTab: state.mode === 'general' ? 'expenses' : 'calc',
        activityLog: [createLogEntry('Reinició la sala desde cero')],
      };
      setState(nextState);
      setTitleDraft(DEFAULT_TITLES[state.mode]);
      showToast('Sala reiniciada desde cero');
    } else {
      setState(DEFAULT_STATE);
      setTitleDraft(DEFAULT_TITLES.asado);
      localStorage.removeItem(STORAGE_KEY);
      showToast('Nueva juntada lista para elegir modo');
    }

    setIsEditingTitle(false);
    setShowResetModal(false);
    setResetConfirmInput('');
    setEditingExpenseId(null);
    setDeletedBackup(null);
    setExpandedBalanceIds({});
    setExpenseDesc('');
    setExpenseAmountDigits('');
    setPayerMode('single');
    setMultiPayerDigits({});
    setExpenseType('general');
    setCustomSplitMode('equal');
    setCustomParticipantIds([]);
    setExactAmountsDigits({});
  };

  const completedCount = shoppingList.filter(
    (item) => state.calc.checkedItems[item.id]
  ).length;

  const navTabs =
    state.mode === 'asado'
      ? [
          { id: 'calc', label: 'Calculadora', icon: Calculator },
          { id: 'expenses', label: 'Gastos', icon: Receipt },
          { id: 'summary', label: 'Cuentas', icon: Scale },
        ]
      : [
          { id: 'expenses', label: 'Gastos', icon: Receipt },
          { id: 'summary', label: 'Cuentas', icon: Scale },
        ];

  const showOnboardingScreen = !roomId && !state.hasSelectedMode;

  return (
    <div className="min-h-screen bg-[#121417] text-[#F3F4F6] flex flex-col items-center">
      {/* Toast flotante */}
      {toast && (
        <div
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-sm ${
            toast.withUndo ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div
            className={`px-4 py-2.5 rounded-xl border shadow-xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 ${
              toast.tone === 'error'
                ? 'bg-[#1A1D23] border-[#EF4444] text-[#EF4444]'
                : 'bg-[#1A1D23] border-[#10B981] text-[#10B981]'
            }`}
          >
            <span className="leading-snug">{toast.message}</span>
            {toast.withUndo && deletedBackup && (
              <button
                type="button"
                onClick={handleUndoDelete}
                className="px-2.5 py-1 rounded-lg bg-[#F97316] text-[#121417] text-xs font-black flex items-center gap-1 shrink-0 active:scale-95 transition"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Deshacer</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== PANTALLA INICIAL COMPACTA ==================== */}
      {showOnboardingScreen ? (
        <div className="w-full max-w-md min-h-screen flex flex-col justify-center px-5 py-6">
          <div className="space-y-5">
            {/* Marca + acceso a historial */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#1A1D23] border border-[#2A2E37] flex items-center justify-center text-xl shadow-sm">
                  🐭
                </div>
                <div>
                  <h1 className="text-sm font-extrabold tracking-tight text-[#F3F4F6]">
                    no me robes <span className="text-[#F97316]">ratón</span>
                  </h1>
                  <p className="text-[11px] text-gray-400">
                    Cuentas claras, amistad intacta
                  </p>
                </div>
              </div>

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1A1D23] border border-[#2A2E37] text-xs font-bold text-gray-200 hover:border-[#F97316]/60 active:scale-95 transition"
                >
                  <History className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>Historial ({history.length})</span>
                </button>
              )}
            </div>

            {/* Título */}
            <div className="space-y-1">
              <h2 className="text-2xl font-black tracking-tight text-[#F3F4F6]">
                ¿Qué vamos a organizar hoy?
              </h2>
              <p className="text-xs text-gray-400 leading-relaxed">
                Elegí el formato de la juntada para adaptar la herramienta.
              </p>
            </div>

            {/* Tarjetas de elección de modo */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => handleChooseInitialMode('asado')}
                className="w-full text-left p-4 rounded-2xl bg-[#1A1D23] border border-[#2A2E37] hover:border-[#F97316] active:scale-[0.99] transition group space-y-2.5 shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#F97316]/15 border border-[#F97316]/30 text-[#F97316] flex items-center justify-center">
                      <Flame className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-[#F3F4F6] group-hover:text-[#F97316] transition">
                        Modo Asado
                      </h3>
                      <p className="text-xs text-gray-400">
                        Calculadora de compras + división inteligente
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-500 group-hover:text-[#F97316] group-hover:translate-x-0.5 transition" />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <span className="px-2 py-0.5 rounded-md bg-[#121417] border border-[#2A2E37] text-[10px] font-semibold text-gray-300">
                    🥩 Calcula carne, carbón y bebida
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#121417] border border-[#2A2E37] text-[10px] font-semibold text-gray-300">
                    🍺 Separa quién toma alcohol
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleChooseInitialMode('general')}
                className="w-full text-left p-4 rounded-2xl bg-[#1A1D23] border border-[#2A2E37] hover:border-[#10B981] active:scale-[0.99] transition group space-y-2.5 shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] flex items-center justify-center">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-[#F3F4F6] group-hover:text-[#10B981] transition">
                        Modo General
                      </h3>
                      <p className="text-xs text-gray-400">
                        Viajes, cenas, previas, cumpleaños o regalos
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-500 group-hover:text-[#10B981] group-hover:translate-x-0.5 transition" />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <span className="px-2 py-0.5 rounded-md bg-[#121417] border border-[#2A2E37] text-[10px] font-semibold text-gray-300">
                    🧾 Directo a cargar gastos
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#121417] border border-[#2A2E37] text-[10px] font-semibold text-gray-300">
                    ✂️ División por persona o grupo
                  </span>
                </div>
              </button>
            </div>

            {/* Unirse a sala existente */}
            <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-2">
              <p className="text-[11px] font-bold text-gray-400 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#10B981]" />
                <span>¿Ya armaron una sala en vivo?</span>
              </p>
              <form onSubmit={handleJoinRoom} className="flex gap-2">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value)}
                  placeholder="Pegá el código (ej: K8M2P9)"
                  className="flex-1 bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2 text-xs font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#F3F4F6] text-[#121417] text-xs font-extrabold active:scale-95 transition shrink-0"
                >
                  Entrar
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== APLICACIÓN PRINCIPAL ==================== */
        <div className="w-full max-w-md min-h-screen flex flex-col relative pb-24">
          {/* Header limpio */}
          <header className="sticky top-0 z-30 bg-[#121417]/95 backdrop-blur-md border-b border-[#2A2E37] px-4 py-3 safe-pt">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-[#1A1D23] border border-[#2A2E37] flex items-center justify-center text-lg shadow-sm shrink-0">
                  🐭
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-xs font-extrabold tracking-tight leading-tight text-[#F3F4F6] truncate">
                      no me robes <span className="text-[#F97316]">ratón</span>
                    </h1>
                    <span className="px-1.5 py-0.5 rounded bg-[#1A1D23] border border-[#2A2E37] text-[9px] font-bold uppercase text-gray-400 shrink-0">
                      {state.mode === 'asado' ? 'Asado' : 'General'}
                    </span>
                    {state.isClosed && (
                      <span
                        className="px-1.5 py-0.5 rounded bg-[#F97316]/15 text-[#F97316] text-[9px] font-bold flex items-center gap-0.5 shrink-0"
                        title="Cuentas cerradas"
                      >
                        <Lock className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>

                  {isEditingTitle ? (
                    <form onSubmit={saveTitle} className="flex items-center gap-1 mt-0.5">
                      <input
                        type="text"
                        autoFocus
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        onBlur={() => saveTitle()}
                        maxLength={35}
                        placeholder={DEFAULT_TITLES[state.mode]}
                        className="bg-[#1A1D23] border border-[#F97316] rounded-lg px-2 py-0.5 text-xs font-bold text-[#F3F4F6] w-36 focus:outline-none"
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={startEditingTitle}
                      className="flex items-center gap-1 text-xs text-[#F97316] font-bold hover:opacity-80 mt-0.5 max-w-full"
                      title="Tocá para editar el nombre de la actividad"
                    >
                      <span className="truncate">{state.eventTitle}</span>
                      <Pencil className="w-3 h-3 shrink-0 opacity-80" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Botón Sala en Vivo */}
                <button
                  type="button"
                  onClick={() => setShowRoomModal(true)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11px] font-extrabold active:scale-95 transition ${
                    roomId
                      ? roomStatus === 'error'
                        ? 'bg-[#EF4444]/15 border-[#EF4444]/50 text-[#EF4444]'
                        : 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                      : 'bg-[#1A1D23] border-[#2A2E37] text-gray-300 hover:border-[#F97316]/60'
                  }`}
                  title="Sala compartida en tiempo real"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      roomId
                        ? roomStatus === 'error'
                          ? 'bg-[#EF4444]'
                          : roomStatus === 'syncing' || roomStatus === 'connecting'
                            ? 'bg-[#F97316] animate-pulse'
                            : 'bg-[#10B981] animate-pulse'
                        : 'bg-gray-500'
                    }`}
                  />
                  <span className="max-w-[76px] truncate font-mono">
                    {roomId ? roomId : 'En vivo'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowHistoryModal(true)}
                  className="relative w-9 h-9 rounded-xl bg-[#1A1D23] border border-[#2A2E37] flex items-center justify-center text-gray-300 active:scale-95 transition hover:border-[#F97316]/60"
                  title="Historial de juntadas"
                  aria-label="Historial de juntadas"
                >
                  <History className="w-4 h-4 text-[#F97316]" />
                  {history.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F97316] text-[#121417] text-[10px] font-black flex items-center justify-center">
                      {history.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={openResetModal}
                  className={`w-9 h-9 rounded-xl bg-[#1A1D23] border border-[#2A2E37] flex items-center justify-center transition ${
                    isResetBlockedByClosedUnpaid
                      ? 'opacity-40 cursor-not-allowed text-gray-500'
                      : 'text-gray-300 active:scale-95 hover:border-[#F97316]/60'
                  }`}
                  title={
                    isResetBlockedByClosedUnpaid
                      ? `Bloqueado: faltan marcar ${unpaidTransfersCount} transferencias`
                      : 'Nueva Juntada / Cambiar modo'
                  }
                  aria-label="Nueva Juntada"
                >
                  <RotateCcw
                    className={`w-4 h-4 ${
                      isResetBlockedByClosedUnpaid ? 'text-gray-500' : 'text-[#F97316]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </header>

          {/* Contenido principal por pestaña */}
          <main className="flex-1 px-4 pt-4 space-y-4">
            {/* ==================== PESTAÑA 1: CALCULADORA (SOLO MODO ASADO) ==================== */}
            {state.mode === 'asado' && state.activeTab === 'calc' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">¿Qué compramos?</h2>
                    <p className="text-xs text-gray-400">
                      Calculado en tiempo real según el apetito del grupo
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30">
                    {state.calc.adultsNormal + state.calc.adultsBig + state.calc.kids} pers.
                  </span>
                </div>

                {/* Contadores de comensales */}
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3">
                  {[
                    {
                      key: 'adultsNormal',
                      title: 'Adultos (comen normal)',
                      sub: '~450g carne c/u',
                    },
                    {
                      key: 'adultsBig',
                      title: 'Adultos (de buen comer)',
                      sub: '~650g carne c/u',
                    },
                    {
                      key: 'kids',
                      title: 'Niños',
                      sub: '~250g carne c/u',
                    },
                  ].map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-3 py-1 border-b border-[#2A2E37]/60 last:border-none last:pb-0"
                    >
                      <div>
                        <p className="text-sm font-semibold">{row.title}</p>
                        <p className="text-[11px] text-gray-400">{row.sub}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateCount(row.key, -1)}
                          className="w-11 h-11 rounded-xl bg-[#121417] border border-[#2A2E37] flex items-center justify-center active:scale-95 transition text-gray-200"
                          aria-label={`Restar ${row.title}`}
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        <span className="w-8 text-center text-base font-extrabold tabular-nums">
                          {state.calc[row.key]}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCount(row.key, 1)}
                          className="w-11 h-11 rounded-xl bg-[#F97316] text-[#121417] flex items-center justify-center active:scale-95 transition font-bold"
                          aria-label={`Sumar ${row.title}`}
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Toggles de opciones */}
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">
                    ¿Qué sumamos a la parrilla y mesa?
                  </p>
                  {[
                    { key: 'achuras', label: 'Achuras (chorizo / morcilla)' },
                    { key: 'pan', label: 'Pan' },
                    { key: 'ensalada', label: 'Ensalada' },
                    { key: 'papasFritas', label: 'Papas fritas' },
                    { key: 'alcohol', label: 'Bebidas con alcohol' },
                    { key: 'gaseosas', label: 'Gaseosas / Agua' },
                    { key: 'hielo', label: 'Hielo' },
                  ].map((opt) => {
                    const active = Boolean(state.calc.options[opt.key]);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleCalcOption(opt.key)}
                        className="w-full flex items-center justify-between py-2 px-1 text-left active:opacity-80"
                      >
                        <span className="text-sm font-medium text-[#F3F4F6]">
                          {opt.label}
                        </span>
                        <div
                          className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
                            active ? 'bg-[#F97316]' : 'bg-[#121417] border border-[#2A2E37]'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-[#F3F4F6] shadow transition-transform ${
                              active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Checklist de compras + Asignación de responsable */}
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-[#F97316]" />
                      <h3 className="text-sm font-bold">Lista sugerida</h3>
                    </div>
                    {shoppingList.length > 0 && (
                      <span className="text-xs text-gray-400">
                        {completedCount}/{shoppingList.length} comprado
                      </span>
                    )}
                  </div>

                  {shoppingList.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-4">
                      Sumá comensales arriba para calcular las cantidades.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {shoppingList.map((item) => {
                        const checked = !!state.calc.checkedItems[item.id];
                        const assignedId = state.calc.assignedItems?.[item.id] || '';
                        return (
                          <div
                            key={item.id}
                            className={`p-3 rounded-xl border transition ${
                              checked
                                ? 'bg-[#121417]/60 border-[#2A2E37] opacity-65'
                                : 'bg-[#121417] border-[#2A2E37]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => toggleCheckedItem(item.id)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left active:opacity-80"
                              >
                                <div
                                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                                    checked
                                      ? 'bg-[#10B981] border-[#10B981] text-[#121417]'
                                      : 'border-[#2A2E37] bg-[#1A1D23]'
                                  }`}
                                >
                                  {checked && <Check className="w-4 h-4 stroke-[3]" />}
                                </div>
                                <span className="text-lg leading-none">{item.emoji}</span>
                                <div className="min-w-0">
                                  <p
                                    className={`text-sm font-medium truncate ${
                                      checked
                                        ? 'line-through text-gray-400'
                                        : 'text-[#F3F4F6]'
                                    }`}
                                  >
                                    {item.label}
                                  </p>
                                  <p className="text-[11px] text-gray-500">
                                    {item.category}
                                  </p>
                                </div>
                              </button>

                              <span
                                className={`text-sm font-extrabold shrink-0 px-2.5 py-1 rounded-lg ${
                                  checked
                                    ? 'bg-[#1A1D23] text-gray-400'
                                    : 'bg-[#F97316]/15 text-[#F97316]'
                                }`}
                              >
                                {item.qtyText}
                              </span>
                            </div>

                            {state.participants.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-[#2A2E37]/60 flex items-center justify-between gap-2">
                                <span className="text-[11px] text-gray-400 flex items-center gap-1">
                                  <ShoppingBag className="w-3 h-3 text-[#F97316]" />
                                  <span>Responsable:</span>
                                </span>
                                <select
                                  value={assignedId}
                                  onChange={(e) =>
                                    assignShoppingItem(item.id, e.target.value)
                                  }
                                  className={`bg-[#1A1D23] border rounded-lg px-2 py-1 text-[11px] font-bold focus:outline-none focus:border-[#F97316] ${
                                    assignedId
                                      ? 'border-[#10B981]/50 text-[#10B981]'
                                      : 'border-[#2A2E37] text-gray-400'
                                  }`}
                                >
                                  <option value="">Sin asignar</option>
                                  {state.participants.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={copyShoppingListWhatsApp}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#F97316] text-[#121417] font-extrabold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition shadow-lg shadow-[#F97316]/20"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copiar lista para WhatsApp</span>
                  </button>
                </div>
              </section>
            )}

            {/* ==================== PESTAÑA 2: GASTOS ==================== */}
            {state.activeTab === 'expenses' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold">¿Quién puso qué?</h2>
                    <p className="text-xs text-gray-400">
                      {state.mode === 'asado'
                        ? 'Cargá el grupo y todos los tickets del asado'
                        : 'Cargá los participantes y tickets de la salida o viaje'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-gray-400">Total acumulado</p>
                    <p className="text-base font-extrabold text-[#F97316]">
                      {formatARS(settlement.totalSpent)}
                    </p>
                  </div>
                </div>

                {/* Banner Poka-Yoke cuando las cuentas están cerradas */}
                {state.isClosed && (
                  <div className="p-3.5 rounded-2xl bg-[#F97316]/10 border border-[#F97316]/40 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Lock className="w-4 h-4 text-[#F97316] shrink-0" />
                      <div>
                        <p className="text-xs font-extrabold text-[#F97316]">
                          Cuentas cerradas (solo lectura)
                        </p>
                        <p className="text-[11px] text-gray-300">
                          Los gastos están congelados para que puedan transferir tranquilos.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={toggleCloseAccounts}
                      className="px-2.5 py-1.5 rounded-xl bg-[#1A1D23] border border-[#2A2E37] text-[11px] font-bold text-[#F3F4F6] shrink-0 active:scale-95 transition"
                    >
                      Reabrir
                    </button>
                  </div>
                )}

                {/* Recordatorio de compras asignadas desde la Calculadora */}
                {!state.isClosed && assignedShoppingReminders.length > 0 && (
                  <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <ShoppingBag className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>Compras asignadas (tocá para cargar ticket)</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {assignedShoppingReminders.map((rem) => (
                        <button
                          key={rem.id}
                          type="button"
                          onClick={() => handlePrefillFromAssignedItem(rem)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition active:scale-95 ${
                            rem.alreadyLoaded
                              ? 'bg-[#10B981]/10 border-[#10B981]/40 text-[#10B981]'
                              : 'bg-[#121417] border-[#2A2E37] text-gray-200 hover:border-[#F97316]'
                          }`}
                        >
                          <span>{rem.emoji}</span>
                          <span>
                            {rem.assigneeName}: {rem.shortName}
                          </span>
                          {rem.alreadyLoaded && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 1. Gestión de participantes */}
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-[#F97316]" />
                      Participantes ({state.participants.length})
                    </h3>
                    {!state.isClosed && (
                      <span className="text-[10px] text-gray-400">
                        Máx. {MAX_PARTICIPANT_NAME_LEN} letras c/u
                      </span>
                    )}
                  </div>

                  {!state.isClosed && (
                    <form onSubmit={handleAddParticipant} className="space-y-2">
                      <div
                        className={`grid gap-2 ${
                          isBatchNamesInput ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        <input
                          type="text"
                          value={newName}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!/[\n,;]/.test(val) && val.length > MAX_PARTICIPANT_NAME_LEN) {
                              setNewName(val.slice(0, MAX_PARTICIPANT_NAME_LEN));
                            } else {
                              setNewName(val);
                            }
                          }}
                          placeholder="Ej: Valen o Valen, Juan, Lucas"
                          className="bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                        />
                        {!isBatchNamesInput && (
                          <input
                            type="text"
                            value={newAlias}
                            onChange={(e) => setNewAlias(e.target.value)}
                            placeholder="Alias/CBU (opcional)"
                            className="bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                          />
                        )}
                      </div>

                      {state.mode === 'asado' ? (
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setNewDrinks((v) => !v)}
                            className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                              newDrinks
                                ? 'bg-[#10B981]/15 border-[#10B981]/50 text-[#10B981]'
                                : 'bg-[#121417] border-[#2A2E37] text-gray-400'
                            }`}
                          >
                            <Wine className="w-3.5 h-3.5" />
                            <span>
                              {newDrinks
                                ? isBatchNamesInput
                                  ? 'Toman alcohol'
                                  : 'Toma alcohol'
                                : isBatchNamesInput
                                  ? 'No toman alcohol'
                                  : 'No toma alcohol'}
                            </span>
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-2.5 rounded-xl bg-[#F3F4F6] text-[#121417] text-xs font-extrabold active:scale-95 transition"
                          >
                            {isBatchNamesInput ? '+ Sumar todos' : '+ Sumar'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#F3F4F6] text-[#121417] text-xs font-extrabold active:scale-95 transition"
                        >
                          {isBatchNamesInput
                            ? '+ Sumar todos los participantes'
                            : '+ Sumar participante'}
                        </button>
                      )}
                    </form>
                  )}

                  {state.participants.length === 0 ? (
                    <p className="text-xs text-gray-400 text-center py-2">
                      Agregá arriba a las personas de la juntada para empezar.
                    </p>
                  ) : (
                    <div className="space-y-2 pt-1">
                      {state.participants.map((p) => (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-xl bg-[#121417] border border-[#2A2E37] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{p.name}</p>
                              {!state.isClosed && editingParticipantId === p.id ? (
                                <div className="flex items-center gap-1.5 mt-1">
                                  <input
                                    type="text"
                                    value={editAliasValue}
                                    onChange={(e) => setEditAliasValue(e.target.value)}
                                    placeholder="Alias o CBU"
                                    className="bg-[#1A1D23] border border-[#F97316] rounded-lg px-2 py-1 text-xs text-[#F3F4F6] w-36 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => saveParticipantAlias(p.id)}
                                    className="px-2 py-1 rounded-lg bg-[#10B981] text-[#121417] text-xs font-bold"
                                  >
                                    OK
                                  </button>
                                </div>
                              ) : !state.isClosed ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingParticipantId(p.id);
                                    setEditAliasValue(p.alias || '');
                                  }}
                                  className="text-[11px] text-gray-400 hover:text-[#F97316] flex items-center gap-1"
                                >
                                  <span>{p.alias ? `Alias: ${p.alias}` : '+ Agregar alias'}</span>
                                  <Pencil className="w-2.5 h-2.5" />
                                </button>
                              ) : p.alias ? (
                                <p className="text-[11px] text-gray-400 truncate">
                                  Alias: {p.alias}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {state.mode === 'asado' && (
                                <button
                                  type="button"
                                  disabled={state.isClosed}
                                  onClick={() => toggleParticipantAlcohol(p.id)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition disabled:opacity-60 ${
                                    p.drinksAlcohol
                                      ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                                      : 'bg-[#1A1D23] border-[#2A2E37] text-gray-400'
                                  }`}
                                >
                                  <Wine className="w-3 h-3" />
                                  <span>{p.drinksAlcohol ? 'Toma' : 'No toma'}</span>
                                </button>
                              )}

                              {!state.isClosed && (
                                <button
                                  type="button"
                                  onClick={() => removeParticipant(p.id)}
                                  className="p-2 rounded-lg text-gray-500 hover:text-[#EF4444] active:scale-95"
                                  aria-label={`Eliminar a ${p.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Formulario rápido de ticket */}
                {!state.isClosed && (
                  <form
                    ref={expenseFormRef}
                    onSubmit={handleSaveExpense}
                    className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3 scroll-mt-24"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-[#F97316]" />
                        {editingExpenseId ? 'Editando gasto' : 'Cargar ticket rápido'}
                      </h3>
                      {editingExpenseId && (
                        <button
                          type="button"
                          onClick={cancelEditExpense}
                          className="text-xs text-gray-400 flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" /> Cancelar
                        </button>
                      )}
                    </div>

                    {/* Chips SMED (solo en modo Asado) */}
                    {state.mode === 'asado' && (
                      <div className="flex flex-wrap gap-1.5">
                        {SMED_CHIPS.map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => handleApplySmedChip(chip)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 active:scale-95 transition ${
                              expenseDesc === chip.label
                                ? 'bg-[#F97316]/20 border-[#F97316] text-[#F97316]'
                                : 'bg-[#121417] border-[#2A2E37] text-gray-300 hover:border-[#F97316]/60'
                            }`}
                          >
                            <span>{chip.emoji}</span>
                            <span>{chip.label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Descripción + Monto */}
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={expenseDesc}
                        onChange={(e) => setExpenseDesc(e.target.value)}
                        placeholder={
                          state.mode === 'asado'
                            ? 'Ej: Carnicería, Alcohol, Papas fritas...'
                            : 'Ej: Cena, Nafta, Airbnb, Regalo...'
                        }
                        className="w-full bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-3 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                      />

                      <div className="flex items-stretch gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                            $
                          </span>
                          <input
                            ref={amountInputRef}
                            type="text"
                            inputMode="numeric"
                            value={formattedAmountDisplay}
                            onChange={handleAmountChange}
                            placeholder={
                              payerMode === 'multiple' && multiPayersSum > 0
                                ? formatDigitsES(String(multiPayersSum))
                                : expenseType === 'custom' && customSplitMode === 'exact'
                                  ? formatDigitsES(String(exactAmountsSum || '')) || '0'
                                  : '0'
                            }
                            className="w-full bg-[#121417] border border-[#2A2E37] rounded-xl pl-7 pr-3 py-3 text-sm font-bold text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316] tabular-nums"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleMultiplyThousand}
                          className="px-3.5 rounded-xl bg-[#121417] border border-[#2A2E37] text-xs font-extrabold text-[#F97316] hover:border-[#F97316]/60 active:scale-95 transition shrink-0"
                          title="Multiplicar por 1.000"
                        >
                          +000
                        </button>
                      </div>
                    </div>

                    {/* ¿Quién puso la plata? */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-gray-400 font-medium">
                          ¿Quién puso la plata?
                        </label>
                        {state.participants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPayerMode((prev) =>
                                prev === 'single' ? 'multiple' : 'single'
                              )
                            }
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition active:scale-95 ${
                              payerMode === 'multiple'
                                ? 'bg-[#F97316] border-[#F97316] text-[#121417]'
                                : 'bg-[#121417] border-[#2A2E37] text-[#F97316]'
                            }`}
                          >
                            <DollarSign className="w-3 h-3" />
                            <span>
                              {payerMode === 'multiple' ? 'Pagó 1 solo' : 'Pusieron varios'}
                            </span>
                          </button>
                        )}
                      </div>

                      {state.participants.length === 0 ? (
                        <p className="text-xs text-[#EF4444]">
                          Agregá al menos un participante arriba para cargar gastos.
                        </p>
                      ) : payerMode === 'single' ? (
                        <div className="flex flex-wrap gap-1.5">
                          {state.participants.map((p) => {
                            const selected = expensePayerId === p.id;
                            return (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setExpensePayerId(p.id)}
                                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                                  selected
                                    ? 'bg-[#F97316] border-[#F97316] text-[#121417]'
                                    : 'bg-[#121417] border-[#2A2E37] text-gray-300'
                                }`}
                              >
                                {p.name}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-[#121417] border border-[#2A2E37] space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-gray-300">
                              ¿Cuánto puso cada uno?
                            </span>
                            <button
                              type="button"
                              onClick={handleSplitPayersEqually}
                              className="text-[11px] font-bold text-[#F97316] hover:underline"
                            >
                              Partes iguales
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            {state.participants.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 bg-[#1A1D23] border border-[#2A2E37] rounded-xl px-2.5 py-1.5"
                              >
                                <span className="text-xs font-bold text-[#F3F4F6] truncate">
                                  {p.name}
                                </span>
                                <div className="relative w-32 shrink-0">
                                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                                    $
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    value={formatDigitsES(multiPayerDigits[p.id] || '')}
                                    onChange={(e) =>
                                      handleMultiPayerAmountChange(p.id, e.target.value)
                                    }
                                    placeholder="0"
                                    className="w-full bg-[#121417] border border-[#2A2E37] rounded-lg pl-6 pr-2.5 py-1.5 text-xs font-bold text-right text-[#F3F4F6] placeholder-gray-600 focus:outline-none focus:border-[#F97316] tabular-nums"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2A2E37] text-[11px]">
                            <span className="text-gray-400">
                              Suma pagada:{' '}
                              <strong className="text-[#F3F4F6]">
                                {formatARS(multiPayersSum)}
                              </strong>
                            </span>

                            {expenseAmountDigits ? (
                              Number(expenseAmountDigits) === multiPayersSum ? (
                                <span className="text-[#10B981] font-bold">
                                  ✓ Coincide con el total
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpenseAmountDigits(
                                      multiPayersSum > 0 ? String(multiPayersSum) : ''
                                    )
                                  }
                                  className="text-[#F97316] font-bold underline"
                                >
                                  Usar {formatARS(multiPayersSum)} como total
                                </button>
                              )
                            ) : (
                              <span className="text-gray-500">
                                Se usará como total del ticket
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Quiénes pagan (consumen) este ticket */}
                    <div className="space-y-2">
                      <label className="text-xs text-gray-400 font-medium">
                        ¿Quiénes pagan este ticket?
                      </label>
                      <div
                        className={`grid gap-1.5 ${
                          state.mode === 'asado' ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectExpenseType('general')}
                          className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border transition ${
                            expenseType === 'general'
                              ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                              : 'bg-[#121417] border-[#2A2E37] text-gray-400'
                          }`}
                        >
                          Todos
                        </button>

                        {state.mode === 'asado' && (
                          <button
                            type="button"
                            onClick={() => handleSelectExpenseType('alcohol')}
                            disabled={!hasDrinkers}
                            className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border transition flex items-center justify-center gap-1 ${
                              !hasDrinkers
                                ? 'bg-[#121417]/50 border-[#2A2E37]/50 text-gray-600 cursor-not-allowed'
                                : expenseType === 'alcohol'
                                  ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                                  : 'bg-[#121417] border-[#2A2E37] text-gray-400'
                            }`}
                          >
                            <Wine className="w-3 h-3 shrink-0" />
                            <span>Solo alcohol</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSelectExpenseType('custom')}
                          className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border transition flex items-center justify-center gap-1 ${
                            expenseType === 'custom'
                              ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                              : 'bg-[#121417] border-[#2A2E37] text-gray-400'
                          }`}
                        >
                          <Users className="w-3 h-3 shrink-0" />
                          <span>Elegir quiénes</span>
                        </button>
                      </div>

                      {state.mode === 'asado' && !hasDrinkers && (
                        <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
                          <AlertTriangle className="w-3 h-3 text-[#F97316] shrink-0" />
                          <span>
                            "Solo alcohol" deshabilitado porque nadie está marcado como "Toma".
                          </span>
                        </p>
                      )}

                      {expenseType === 'custom' && (
                        <div className="p-2.5 rounded-xl bg-[#121417] border border-[#2A2E37] space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-gray-300">
                              {customSplitMode === 'equal'
                                ? `Partes iguales (${customParticipantIds.length}/${state.participants.length})`
                                : 'Monto exacto por persona'}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                setCustomSplitMode((prev) =>
                                  prev === 'equal' ? 'exact' : 'equal'
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition active:scale-95 ${
                                customSplitMode === 'exact'
                                  ? 'bg-[#F97316] border-[#F97316] text-[#121417]'
                                  : 'bg-[#1A1D23] border-[#2A2E37] text-[#F97316]'
                              }`}
                            >
                              <DollarSign className="w-3 h-3" />
                              <span>Por persona ($)</span>
                            </button>
                          </div>

                          {state.participants.length === 0 ? (
                            <p className="text-xs text-gray-500">
                              No hay participantes cargados todavía.
                            </p>
                          ) : customSplitMode === 'equal' ? (
                            <div className="flex flex-wrap gap-1.5">
                              {state.participants.map((p) => {
                                const checked = customParticipantIds.includes(p.id);
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => toggleCustomParticipant(p.id)}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1 transition active:scale-95 ${
                                      checked
                                        ? 'bg-[#10B981]/15 border-[#10B981] text-[#10B981]'
                                        : 'bg-[#1A1D23] border-[#2A2E37] text-gray-500'
                                    }`}
                                  >
                                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                                    <span>{p.name}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="space-y-1.5">
                                {state.participants.map((p) => (
                                  <div
                                    key={p.id}
                                    className="flex items-center justify-between gap-2 bg-[#1A1D23] border border-[#2A2E37] rounded-xl px-2.5 py-1.5"
                                  >
                                    <span className="text-xs font-bold text-[#F3F4F6] truncate">
                                      {p.name}
                                    </span>
                                    <div className="relative w-32 shrink-0">
                                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                                        $
                                      </span>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={formatDigitsES(exactAmountsDigits[p.id] || '')}
                                        onChange={(e) =>
                                          handleExactAmountChange(p.id, e.target.value)
                                        }
                                        placeholder="0"
                                        className="w-full bg-[#121417] border border-[#2A2E37] rounded-lg pl-6 pr-2.5 py-1.5 text-xs font-bold text-right text-[#F3F4F6] placeholder-gray-600 focus:outline-none focus:border-[#F97316] tabular-nums"
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2A2E37] text-[11px]">
                                <span className="text-gray-400">
                                  Asignado:{' '}
                                  <strong className="text-[#F3F4F6]">
                                    {formatARS(exactAmountsSum)}
                                  </strong>
                                </span>

                                {expenseAmountDigits ? (
                                  Number(expenseAmountDigits) === exactAmountsSum ? (
                                    <span className="text-[#10B981] font-bold">
                                      ✓ Coincide con el total
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpenseAmountDigits(
                                          exactAmountsSum > 0 ? String(exactAmountsSum) : ''
                                        )
                                      }
                                      className="text-[#F97316] font-bold underline"
                                    >
                                      Usar {formatARS(exactAmountsSum)} como total
                                    </button>
                                  )
                                ) : (
                                  <span className="text-gray-500">
                                    Se usará como total del ticket
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3.5 rounded-xl bg-[#F97316] text-[#121417] font-extrabold text-sm active:scale-[0.98] transition"
                    >
                      {editingExpenseId ? 'Guardar cambios' : 'Agregar gasto'}
                    </button>
                  </form>
                )}

                {/* 3. Listado de gastos */}
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3">
                  <h3 className="text-sm font-bold">
                    Tickets cargados ({state.expenses.length})
                  </h3>

                  {state.expenses.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-4">
                      Todavía no cargaron ningún ticket. ¡Cargalo arriba!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {state.expenses.map((exp) => {
                        const payers = getNormalizedPayers(exp);
                        const payerText =
                          payers.length > 1
                            ? payers
                                .map((py) => {
                                  const person = state.participants.find(
                                    (p) => p.id === py.participantId
                                  );
                                  return `${person?.name || '?'} (${formatARS(py.amount)})`;
                                })
                                .join(' + ')
                            : state.participants.find(
                                (p) => p.id === payers[0]?.participantId
                              )?.name || 'Desconocido';

                        const isExact = exp.type === 'custom' && exp.splitMode === 'exact';
                        const customNames =
                          exp.type === 'custom'
                            ? state.participants
                                .filter((p) => (exp.participantIds || []).includes(p.id))
                                .map((p) =>
                                  isExact && exp.exactAmounts?.[p.id]
                                    ? `${p.name} ${formatARS(exp.exactAmounts[p.id])}`
                                    : p.name
                                )
                            : [];

                        return (
                          <div
                            key={exp.id}
                            className="p-3 rounded-xl bg-[#121417] border border-[#2A2E37] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-sm font-bold truncate">{exp.description}</p>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    exp.type === 'alcohol'
                                      ? 'bg-[#F97316]/15 text-[#F97316]'
                                      : exp.type === 'custom'
                                        ? 'bg-[#10B981]/15 text-[#10B981]'
                                        : 'bg-[#2A2E37] text-gray-300'
                                  }`}
                                >
                                  {exp.type === 'alcohol'
                                    ? 'Alcohol'
                                    : isExact
                                      ? 'Por persona ($)'
                                      : exp.type === 'custom'
                                        ? `${customNames.length} pers.`
                                        : 'Todos'}
                                </span>
                              </div>
                              <p className="text-xs text-gray-400">
                                {payers.length > 1 ? 'Pusieron ' : 'Pagó '}
                                <span className="text-[#F3F4F6] font-semibold">
                                  {payerText}
                                </span>
                                {exp.type === 'custom' && customNames.length > 0 && (
                                  <span className="text-gray-500">
                                    {' '}
                                    • Para: {customNames.join(', ')}
                                  </span>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-sm font-extrabold text-[#F3F4F6] mr-1">
                                {formatARS(exp.amount)}
                              </span>
                              {!state.isClosed && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditExpense(exp)}
                                    className="p-2 rounded-lg bg-[#1A1D23] border border-[#2A2E37] text-gray-300 active:scale-95"
                                    aria-label="Editar gasto"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeExpense(exp.id)}
                                    className="p-2 rounded-lg bg-[#1A1D23] border border-[#2A2E37] text-[#EF4444] active:scale-95"
                                    aria-label="Borrar gasto"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 4. Log de actividad / Trazabilidad */}
                {state.activityLog && state.activityLog.length > 0 && (
                  <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowLogPanel((v) => !v)}
                      className="w-full px-3.5 py-3 flex items-center justify-between text-left active:opacity-80"
                    >
                      <div className="flex items-center gap-2">
                        <ClipboardList className="w-4 h-4 text-[#F97316]" />
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
                          Registro de actividad ({state.activityLog.length})
                        </span>
                      </div>
                      {showLogPanel ? (
                        <ChevronUp className="w-4 h-4 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-gray-400" />
                      )}
                    </button>

                    {showLogPanel && (
                      <div className="px-3.5 pb-3.5 pt-1 border-t border-[#2A2E37] space-y-1.5 max-h-48 overflow-y-auto">
                        {state.activityLog.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-start justify-between gap-2 text-[11px] py-1 border-b border-[#2A2E37]/40 last:border-none"
                          >
                            <span className="text-gray-300">{entry.text}</span>
                            <span className="text-gray-500 font-mono shrink-0">
                              {entry.time}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* ==================== PESTAÑA 3: CUENTAS CLARAS ==================== */}
            {state.activeTab === 'summary' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">¿Quién paga?</h2>
                    <p className="text-xs text-gray-400">
                      Mínima cantidad de transferencias para quedar a mano
                    </p>
                  </div>

                  {/* Botón Cerrar / Reabrir cuentas */}
                  {state.expenses.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleCloseAccounts}
                      className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 shrink-0 active:scale-95 transition ${
                        state.isClosed
                          ? 'bg-[#F97316] border-[#F97316] text-[#121417]'
                          : 'bg-[#1A1D23] border-[#2A2E37] text-gray-200 hover:border-[#F97316]/60'
                      }`}
                    >
                      {state.isClosed ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Reabrir cuentas</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-[#F97316]" />
                          <span>Cerrar cuentas</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Resumen superior */}
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                      Total gastado
                    </span>
                    <span className="text-2xl font-black text-[#F97316]">
                      {formatARS(settlement.totalSpent)}
                    </span>
                  </div>

                  {state.mode === 'asado' ? (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#2A2E37]">
                      <div className="bg-[#121417] border border-[#2A2E37] rounded-xl p-3">
                        <p className="text-[11px] text-gray-400">
                          {settlement.totalCustom > 0 ? 'Base s/ alcohol' : 'No toma alcohol'}
                        </p>
                        <p className="text-base font-extrabold text-[#F3F4F6] mt-0.5">
                          {formatARS(settlement.costNoAlcohol)}
                        </p>
                      </div>
                      <div className="bg-[#121417] border border-[#2A2E37] rounded-xl p-3">
                        <p className="text-[11px] text-gray-400 flex items-center gap-1">
                          <Wine className="w-3 h-3 text-[#F97316]" />{' '}
                          {settlement.totalCustom > 0 ? 'Base c/ alcohol' : 'Con alcohol'}
                        </p>
                        <p className="text-base font-extrabold text-[#F97316] mt-0.5">
                          {formatARS(settlement.costWithAlcohol)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#2A2E37]">
                      <div className="bg-[#121417] border border-[#2A2E37] rounded-xl p-3">
                        <p className="text-[11px] text-gray-400">Participantes</p>
                        <p className="text-base font-extrabold text-[#F3F4F6] mt-0.5">
                          {state.participants.length} pers.
                        </p>
                      </div>
                      <div className="bg-[#121417] border border-[#2A2E37] rounded-xl p-3">
                        <p className="text-[11px] text-gray-400">
                          {settlement.totalCustom > 0 ? 'Base gastos grales.' : 'Por persona'}
                        </p>
                        <p className="text-base font-extrabold text-[#F97316] mt-0.5">
                          {formatARS(settlement.costNoAlcohol)}
                        </p>
                      </div>
                    </div>
                  )}

                  {settlement.totalCustom > 0 && (
                    <p className="text-[11px] text-[#10B981] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Hay gastos personalizados ({formatARS(settlement.totalCustom)}) sumados solo a quienes participaron.
                      </span>
                    </p>
                  )}

                  {settlement.alcoholWarning && (
                    <div className="p-2.5 rounded-xl bg-[#F97316]/10 border border-[#F97316]/40 flex items-start gap-2 text-xs text-[#F97316]">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Hay gastos de alcohol cargados pero nadie está marcado como "Toma alcohol". Se dividió entre todos por ahora.
                      </span>
                    </div>
                  )}
                </div>

                {/* Transferencias simplificadas + checklist de pagos + toggle Redondear a $100 */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1 gap-2">
                    <div>
                      <h3 className="text-sm font-bold">
                        Transferencias ({settlement.transfers.length})
                      </h3>
                      {settlement.transfers.length > 0 && (
                        <p className="text-[11px] text-[#10B981] font-semibold">
                          {paidTransfersCount} de {settlement.transfers.length} pagadas
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={state.isClosed}
                      onClick={() =>
                        setState((prev) => ({ ...prev, roundTo100: !prev.roundTo100 }))
                      }
                      className="flex items-center gap-2 py-1 px-2 rounded-xl bg-[#1A1D23] border border-[#2A2E37] active:scale-95 transition disabled:opacity-60"
                    >
                      <span className="text-[11px] font-semibold text-gray-300">
                        Redondear a $100
                      </span>
                      <div
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                          state.roundTo100 ? 'bg-[#F97316]' : 'bg-[#121417] border border-[#2A2E37]'
                        }`}
                      >
                        <div
                          className={`w-3.5 h-3.5 rounded-full bg-[#F3F4F6] shadow transition-transform ${
                            state.roundTo100 ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </div>
                    </button>
                  </div>

                  {settlement.transfers.length > 0 && (
                    <div className="w-full h-2 rounded-full bg-[#1A1D23] border border-[#2A2E37] overflow-hidden">
                      <div
                        className="h-full bg-[#10B981] transition-all duration-300"
                        style={{
                          width: `${Math.round(
                            (paidTransfersCount / settlement.transfers.length) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  )}

                  {state.participants.length === 0 || state.expenses.length === 0 ? (
                    <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-6 text-center space-y-2">
                      <p className="text-sm text-gray-300 font-semibold">
                        Todavía no hay cuentas para dividir
                      </p>
                      <p className="text-xs text-gray-400">
                        Cargá participantes y tickets en la pestaña Gastos.
                      </p>
                    </div>
                  ) : settlement.transfers.length === 0 ? (
                    <div className="bg-[#1A1D23] border border-[#10B981]/40 rounded-2xl p-5 text-center">
                      <p className="text-sm font-bold text-[#10B981]">
                        ¡Están todos a mano! Nadie le debe a nadie.
                      </p>
                    </div>
                  ) : (
                    settlement.transfers.map((t, idx) => {
                      const isPaid = Boolean(state.paidTransfers?.[t.key]);
                      return (
                        <div
                          key={`${t.key}-${idx}`}
                          className={`border rounded-2xl p-3.5 space-y-2.5 transition ${
                            isPaid
                              ? 'bg-[#121417]/70 border-[#10B981]/40 opacity-75'
                              : 'bg-[#1A1D23] border-[#2A2E37]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                                  isPaid
                                    ? 'bg-[#2A2E37] text-gray-400 line-through'
                                    : 'bg-[#EF4444]/15 text-[#EF4444]'
                                }`}
                              >
                                {t.fromName}
                              </span>
                              <ArrowRight className="w-4 h-4 text-gray-500 shrink-0" />
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                                  isPaid
                                    ? 'bg-[#2A2E37] text-gray-400 line-through'
                                    : 'bg-[#10B981]/15 text-[#10B981]'
                                }`}
                              >
                                {t.toName}
                              </span>
                            </div>
                            <span
                              className={`text-lg font-black shrink-0 ${
                                isPaid ? 'text-gray-400 line-through' : 'text-[#F3F4F6]'
                              }`}
                            >
                              {formatARS(t.amount)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-gray-400">
                              <strong className="text-[#F3F4F6]">{t.fromName}</strong> le
                              transfiere{' '}
                              <strong className="text-[#F97316]">{formatARS(t.amount)}</strong>{' '}
                              a <strong className="text-[#F3F4F6]">{t.toName}</strong>
                            </p>

                            <button
                              type="button"
                              onClick={() => toggleTransferPaid(t)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 shrink-0 active:scale-95 transition ${
                                isPaid
                                  ? 'bg-[#10B981] border-[#10B981] text-[#121417]'
                                  : 'bg-[#121417] border-[#2A2E37] text-gray-200 hover:border-[#10B981]/60'
                              }`}
                            >
                              {isPaid ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Pagado</span>
                                </>
                              ) : (
                                <>
                                  <Circle className="w-3.5 h-3.5 text-gray-400" />
                                  <span>Marcar pagado</span>
                                </>
                              )}
                            </button>
                          </div>

                          {t.toAlias && !isPaid && (
                            <div className="flex items-center justify-between gap-2 bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5">
                              <div className="min-w-0">
                                <p className="text-[10px] text-gray-400 uppercase">
                                  Alias / CBU de {t.toName}
                                </p>
                                <p className="text-xs font-mono font-bold text-[#F3F4F6] truncate">
                                  {t.toAlias}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  copyToClipboard(
                                    t.toAlias,
                                    `Alias copiado — Transferí ${formatARS(t.amount)} a ${t.toName}`,
                                    3800
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#1A1D23] border border-[#2A2E37] text-xs font-bold text-[#F97316] flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copiar</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Resumen de saldos con despliegue opcional por persona */}
                {settlement.balances.length > 0 && settlement.totalSpent > 0 && (
                  <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                          Resumen de saldos
                        </h3>
                        <p className="text-[10px] text-gray-500">
                          Tocá una persona para ver su detalle
                        </p>
                      </div>
                      {state.roundTo100 && (
                        <span className="text-[10px] font-semibold text-[#F97316]">
                          Redondeado a $100
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {settlement.balances.map((b) => {
                        const isPositive = b.displayNet > 0;
                        const isNegative = b.displayNet < 0;
                        const isExpanded = Boolean(expandedBalanceIds[b.id]);

                        return (
                          <div
                            key={b.id}
                            className="rounded-xl bg-[#121417] border border-[#2A2E37] overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() => toggleBalanceDetails(b.id)}
                              className="w-full p-2.5 flex items-center justify-between gap-2 text-left active:opacity-80 transition"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-sm text-[#F3F4F6] block truncate">
                                  {b.name}
                                </span>
                                <p className="text-[11px] text-gray-400">
                                  Puso {formatARS(b.paid)} • Le toca {formatARS(b.owes)}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`font-extrabold text-sm ${
                                    isPositive
                                      ? 'text-[#10B981]'
                                      : isNegative
                                        ? 'text-[#EF4444]'
                                        : 'text-gray-400'
                                  }`}
                                >
                                  {isPositive
                                    ? `+${formatARS(b.displayNet)}`
                                    : isNegative
                                      ? `-${formatARS(Math.abs(b.displayNet))}`
                                      : 'A mano'}
                                </span>

                                <div className="w-6 h-6 rounded-lg bg-[#1A1D23] border border-[#2A2E37] flex items-center justify-center text-gray-400">
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </div>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="px-3 pb-3 pt-2.5 border-t border-[#2A2E37] bg-[#16191F] space-y-3 text-xs">
                                {/* Bloque 1: Lo que puso */}
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#10B981]">
                                      Plata que puso
                                    </p>
                                    <span className="text-[11px] font-extrabold text-[#10B981]">
                                      {formatARS(b.paid)}
                                    </span>
                                  </div>
                                  {b.paidItems.length === 0 ? (
                                    <p className="text-[11px] text-gray-500">
                                      No pagó ningún ticket directamente.
                                    </p>
                                  ) : (
                                    <div className="space-y-1">
                                      {b.paidItems.map((item, idx) => (
                                        <div
                                          key={`paid-${item.id}-${idx}`}
                                          className="flex items-center justify-between gap-2 text-[11px] text-gray-300"
                                        >
                                          <span className="truncate">
                                            {item.description}
                                            {item.isSharedPay && (
                                              <span className="text-gray-500">
                                                {' '}
                                                (aporte de {formatARS(item.totalTicket)})
                                              </span>
                                            )}
                                          </span>
                                          <span className="font-bold text-[#F3F4F6] shrink-0">
                                            +{formatARS(item.amount)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Bloque 2: Parte que le corresponde */}
                                <div className="space-y-1 pt-2 border-t border-[#2A2E37]/60">
                                  <div className="flex items-center justify-between">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#F97316]">
                                      Parte que le corresponde
                                    </p>
                                    <span className="text-[11px] font-extrabold text-[#F97316]">
                                      {formatARS(b.owes)}
                                    </span>
                                  </div>
                                  {b.consumedItems.length === 0 ? (
                                    <p className="text-[11px] text-gray-500">
                                      No participó en ningún gasto.
                                    </p>
                                  ) : (
                                    <div className="space-y-1">
                                      {b.consumedItems.map((item, idx) => (
                                        <div
                                          key={`owes-${item.id}-${idx}`}
                                          className="flex items-center justify-between gap-2 text-[11px] text-gray-300"
                                        >
                                          <span className="truncate">
                                            {item.description}{' '}
                                            <span className="text-gray-500">
                                              ({item.tag})
                                            </span>
                                          </span>
                                          <span className="font-bold text-gray-200 shrink-0">
                                            -{formatARS(item.amount)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* Resultado neto */}
                                <div className="pt-2 border-t border-[#2A2E37] flex items-center justify-between gap-2 text-[11px]">
                                  <span className="text-gray-400">
                                    Balance ({formatARS(b.paid)} − {formatARS(b.owes)}):
                                  </span>
                                  <span
                                    className={`font-extrabold text-right ${
                                      isPositive
                                        ? 'text-[#10B981]'
                                        : isNegative
                                          ? 'text-[#EF4444]'
                                          : 'text-gray-300'
                                    }`}
                                  >
                                    {isPositive
                                      ? `Recibe ${formatARS(b.displayNet)}`
                                      : isNegative
                                        ? `Debe ${formatARS(Math.abs(b.displayNet))}`
                                        : 'Queda en $0'}
                                    {state.roundTo100 && (
                                      <span className="text-[10px] font-normal text-gray-400">
                                        {' '}
                                        (redondeado)
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Acciones finales: WhatsApp + Guardar en historial */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={shareSummaryWhatsApp}
                    className="w-full py-4 px-4 rounded-2xl bg-[#F97316] text-[#121417] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#F97316]/25 active:scale-[0.98] transition"
                  >
                    <Copy className="w-5 h-5" />
                    <span>Copiar resumen para WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={openSaveHistoryModal}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#1A1D23] border border-[#2A2E37] text-[#F3F4F6] font-bold text-sm flex items-center justify-center gap-2 hover:border-[#F97316]/60 active:scale-[0.98] transition"
                  >
                    <BookmarkPlus className="w-4 h-4 text-[#F97316]" />
                    <span>Guardar en historial</span>
                  </button>
                </div>
              </section>
            )}
          </main>

          {/* Barra de navegación fija inferior */}
          <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-[#1A1D23]/95 backdrop-blur-md border-t border-[#2A2E37] px-2 pt-2 safe-pb">
            <div
              className={`grid gap-1 ${
                navTabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {navTabs.map((tab) => {
                const Icon = tab.icon;
                const active = state.activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, activeTab: tab.id }))}
                    className={`flex flex-col items-center justify-center py-2 rounded-xl transition active:scale-95 ${
                      active
                        ? 'text-[#F97316] bg-[#F97316]/10'
                        : 'text-gray-400 hover:text-[#F3F4F6]'
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-1" />
                    <span className="text-[11px] font-bold">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      )}

      {/* Modal Poka-Yoke: Alerta de dedo gordo (Outlier) */}
      {outlierConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1A1D23] border border-[#F97316]/60 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#F3F4F6]">
                  ¿Revisaste bien el monto?
                </h3>
                <p className="text-xs text-gray-300 leading-relaxed">
                  Vas a cargar{' '}
                  <strong className="text-[#F97316]">
                    {formatARS(outlierConfirm.amount)}
                  </strong>{' '}
                  por <strong className="text-[#F3F4F6]">"{outlierConfirm.desc}"</strong>
                  {outlierConfirm.avg > 0
                    ? ` (es bastante más alto que el promedio de ${formatARS(outlierConfirm.avg)} de los demás tickets).`
                    : '.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOutlierConfirm(null)}
                className="py-3 rounded-xl bg-[#121417] border border-[#2A2E37] text-sm font-bold text-gray-300 active:scale-95 transition"
              >
                Corregir
              </button>
              <button
                type="button"
                onClick={outlierConfirm.onConfirm}
                className="py-3 rounded-xl bg-[#F97316] text-[#121417] text-sm font-extrabold active:scale-95 transition"
              >
                Sí, está bien
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Sala Compartida en Tiempo Real */}
      {showRoomModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center shrink-0">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Sala en tiempo real
                  </h3>
                  <p className="text-xs text-gray-400">
                    Todos cargan gastos desde su celu
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRoomModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-[#F3F4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {roomId ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[#121417] border border-[#10B981]/40 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] uppercase tracking-wider text-gray-400 font-bold">
                      Código de sala ({state.mode === 'asado' ? 'Asado' : 'General'})
                    </span>
                    <span className="text-[11px] font-bold text-[#10B981]">
                      {roomStatus === 'syncing'
                        ? 'Guardando...'
                        : roomStatus === 'error'
                          ? 'Error de red'
                          : '● Sincronizado'}
                    </span>
                  </div>
                  <p className="text-xl font-black tracking-wider text-[#F3F4F6] font-mono">
                    {roomId}
                  </p>
                  <p className="text-[11px] text-gray-400 break-all">
                    {getRoomShareURL(roomId)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(
                      getRoomShareURL(roomId),
                      '¡Link de sala copiado! Mandalo al grupo'
                    )
                  }
                  className="w-full py-3.5 px-4 rounded-xl bg-[#F97316] text-[#121417] font-extrabold text-sm flex items-center justify-center gap-2 active:scale-95 transition"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copiar link para invitar</span>
                </button>

                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#121417] border border-[#EF4444]/40 text-xs font-bold text-[#EF4444] flex items-center justify-center gap-1.5 active:scale-95 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir de sala</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <p className="text-xs text-gray-300 leading-relaxed">
                    Creá una sala compartida en modo{' '}
                    <strong className="text-[#F97316]">
                      {state.mode === 'asado' ? 'Asado' : 'General'}
                    </strong>{' '}
                    y pasales el link por WhatsApp.
                  </p>

                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    disabled={roomStatus === 'connecting'}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#F97316] text-[#121417] font-extrabold text-sm flex items-center justify-center gap-2 active:scale-95 transition disabled:opacity-60"
                  >
                    <Radio className="w-4 h-4" />
                    <span>
                      {roomStatus === 'connecting'
                        ? 'Creando sala...'
                        : 'Crear sala compartida'}
                    </span>
                  </button>
                </div>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-[#2A2E37] w-full" />
                  <span className="bg-[#1A1D23] px-2 text-[11px] text-gray-500 uppercase font-bold">
                    o unite a una
                  </span>
                  <div className="border-t border-[#2A2E37] w-full" />
                </div>

                <form onSubmit={handleJoinRoom} className="flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder="Ej: K8M2P9"
                    className="flex-1 bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5 text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-[#F3F4F6] text-[#121417] text-xs font-extrabold active:scale-95 transition"
                  >
                    Entrar
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Guardar en historial */}
      {showSaveHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveToHistory}
            className="w-full max-w-sm bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F97316]/15 text-[#F97316] flex items-center justify-center shrink-0">
                  <BookmarkPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Guardar en historial
                  </h3>
                  <p className="text-xs text-gray-400">
                    Total: {formatARS(settlement.totalSpent)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveHistoryModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-[#F3F4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-gray-400 font-medium">
                Título de la juntada
              </label>
              <input
                type="text"
                autoFocus
                value={historyTitle}
                onChange={(e) => setHistoryTitle(e.target.value)}
                placeholder="Ej: Asado viernes, Viaje Córdoba..."
                maxLength={45}
                className="w-full bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-3 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowSaveHistoryModal(false)}
                className="py-3 rounded-xl bg-[#121417] border border-[#2A2E37] text-sm font-bold text-gray-300 active:scale-95 transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="py-3 rounded-xl bg-[#F97316] text-[#121417] text-sm font-extrabold active:scale-95 transition"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Ver historial de juntadas */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md max-h-[85vh] bg-[#1A1D23] border-t sm:border border-[#2A2E37] rounded-t-3xl sm:rounded-2xl flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#2A2E37]">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-[#F97316]" />
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">
                    Historial de juntadas
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {history.length}{' '}
                    {history.length === 1 ? 'juntada guardada' : 'juntadas guardadas'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-2 rounded-xl bg-[#121417] border border-[#2A2E37] text-gray-300 active:scale-95"
                aria-label="Cerrar historial"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {history.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <p className="text-sm font-semibold text-gray-300">
                    Todavía no guardaste ninguna juntada
                  </p>
                  <p className="text-xs text-gray-400">
                    Cuando cierres las cuentas, tocá "Guardar en historial" en la pestaña Cuentas.
                  </p>
                </div>
              ) : (
                history.map((item) => {
                  const isExpanded = expandedHistoryId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="bg-[#121417] border border-[#2A2E37] rounded-2xl p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHistoryId(isExpanded ? null : item.id)
                          }
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-extrabold text-[#F3F4F6] truncate">
                              {item.title}
                            </p>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            {formatDateAR(item.dateISO)} • {item.participantsCount} pers.
                          </p>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-black text-[#F97316]">
                            {formatARS(item.totalSpent)}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteHistoryEntry(item.id)}
                            className="p-2 rounded-lg bg-[#1A1D23] border border-[#2A2E37] text-[#EF4444] active:scale-95"
                            aria-label="Borrar del historial"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-2.5 border-t border-[#2A2E37] space-y-3 text-xs">
                          <div className="space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                              Gastos ({item.expenses?.length || 0})
                            </p>
                            {(item.expenses || []).map((exp, idx) => (
                              <div
                                key={`${exp.id || idx}`}
                                className="flex items-center justify-between text-gray-300"
                              >
                                <span className="truncate pr-2">
                                  {exp.description}{' '}
                                  <span className="text-gray-500">({exp.payerName})</span>
                                </span>
                                <span className="font-bold shrink-0">
                                  {formatARS(exp.amount)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                              Transferencias{item.roundTo100 ? ' (redondeo $100)' : ''}
                            </p>
                            {!item.transfers || item.transfers.length === 0 ? (
                              <p className="text-[#10B981] font-semibold">
                                Todos a mano, sin transferencias.
                              </p>
                            ) : (
                              item.transfers.map((t, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between bg-[#1A1D23] px-2.5 py-1.5 rounded-lg"
                                >
                                  <span>
                                    <strong className="text-[#EF4444]">{t.fromName}</strong> →{' '}
                                    <strong className="text-[#10B981]">{t.toName}</strong>
                                  </span>
                                  <span className="font-extrabold text-[#F97316]">
                                    {formatARS(t.amount)}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmación para Nueva Juntada / Cambiar modo */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#F3F4F6]">
                  ¿Arrancar nueva juntada?
                </h3>
                <p className="text-xs text-gray-400">
                  {roomId
                    ? 'Se borrarán los gastos y participantes actuales de esta sala para empezar de cero.'
                    : 'Se borrarán los gastos actuales y volverás a la pantalla inicial para elegir modo. Tu historial se mantiene intacto.'}
                </p>
              </div>
            </div>

            {roomId && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-gray-400 block">
                  Para evitar borrados accidentales, escribí{' '}
                  <strong className="text-[#EF4444]">BORRAR</strong>:
                </label>
                <input
                  type="text"
                  autoFocus
                  value={resetConfirmInput}
                  onChange={(e) => setResetConfirmInput(e.target.value)}
                  placeholder="Escribí BORRAR"
                  className="w-full bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5 text-sm font-mono uppercase placeholder:normal-case placeholder:font-sans text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#EF4444]"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowResetModal(false);
                  setResetConfirmInput('');
                }}
                className="py-3 rounded-xl bg-[#121417] border border-[#2A2E37] text-sm font-bold text-gray-300 active:scale-95 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmReset}
                disabled={
                  Boolean(roomId) && resetConfirmInput.trim().toUpperCase() !== 'BORRAR'
                }
                className="py-3 rounded-xl bg-[#EF4444] text-white text-sm font-extrabold active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Sí, reiniciar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
