import React, { useEffect, useMemo, useState } from 'react';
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
  Share2,
  AlertTriangle,
  ArrowRight,
  Flame,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'no_me_robes_raton_v1';

const DEFAULT_STATE = {
  activeTab: 'calc',
  calc: {
    adultsNormal: 4,
    adultsBig: 2,
    kids: 0,
    options: {
      achuras: true,
      panEnsalada: true,
      alcohol: true,
      gaseosas: true,
      hielo: true,
    },
    checkedItems: {},
  },
  participants: [
    { id: 'p-1', name: 'Valen', drinksAlcohol: true, alias: 'valen.asado' },
    { id: 'p-2', name: 'Juan', drinksAlcohol: true, alias: '' },
    { id: 'p-3', name: 'Lucas', drinksAlcohol: false, alias: '' },
  ],
  expenses: [],
};

const formatARS = (amount) => {
  const rounded = Math.round(amount || 0);
  return '$' + rounded.toLocaleString('es-AR');
};

const roundQty = (num, decimals = 1) => {
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
};

export default function App() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return DEFAULT_STATE;
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_STATE,
        ...parsed,
        calc: {
          ...DEFAULT_STATE.calc,
          ...(parsed.calc || {}),
          options: {
            ...DEFAULT_STATE.calc.options,
            ...(parsed.calc?.options || {}),
          },
          checkedItems: parsed.calc?.checkedItems || {},
        },
        participants: Array.isArray(parsed.participants)
          ? parsed.participants
          : DEFAULT_STATE.participants,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      };
    } catch {
      return DEFAULT_STATE;
    }
  });

  const [toast, setToast] = useState(null);
  const [showResetModal, setShowResetModal] = useState(false);

  // Estados locales de formularios (Pestaña 2)
  const [newName, setNewName] = useState('');
  const [newAlias, setNewAlias] = useState('');
  const [newDrinks, setNewDrinks] = useState(true);
  const [editingParticipantId, setEditingParticipantId] = useState(null);
  const [editAliasValue, setEditAliasValue] = useState('');

  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expensePayerId, setExpensePayerId] = useState('');
  const [expenseType, setExpenseType] = useState('general'); // 'general' | 'alcohol'
  const [editingExpenseId, setEditingExpenseId] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignorar si el almacenamiento está lleno o bloqueado
    }
  }, [state]);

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

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 2400);
  };

  const copyToClipboard = async (text, feedback = '¡Copiado al portapapeles!') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(feedback, 'success');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast(feedback, 'success');
    }
  };

  // ==================== LÓGICA PESTAÑA 1: CALCULADORA ====================
  const shoppingList = useMemo(() => {
    const { adultsNormal, adultsBig, kids, options } = state.calc;
    const totalAdults = adultsNormal + adultsBig;
    const totalPeople = totalAdults + kids;

    if (totalPeople === 0) return [];

    const items = [];

    // Carne principal (asado/vacío/cortes varios)
    const carneKg = roundQty(adultsNormal * 0.45 + adultsBig * 0.65 + kids * 0.25, 1);
    items.push({
      id: 'carne',
      category: 'Carnicería',
      label: 'Carne (asado / vacío / cortes)',
      qtyText: `${carneKg} kg`,
      emoji: '🥩',
    });

    // Achuras
    let achurasKg = 0;
    if (options.achuras) {
      const chorizos = Math.ceil(adultsNormal * 1 + adultsBig * 1.5 + kids * 0.5);
      const morcillas = Math.max(1, Math.ceil(totalAdults * 0.5 + kids * 0.25));
      achurasKg = chorizos * 0.12 + morcillas * 0.12;
      items.push({
        id: 'chorizos',
        category: 'Carnicería',
        label: 'Chorizos',
        qtyText: `${chorizos} u.`,
        emoji: '🌭',
      });
      items.push({
        id: 'morcillas',
        category: 'Carnicería',
        label: 'Morcillas',
        qtyText: `${morcillas} u.`,
        emoji: '🔥',
      });
    }

    // Carbón según total de carne + achuras
    const totalParrillaKg = carneKg + achurasKg;
    const carbonKg = Math.max(4, Math.ceil(totalParrillaKg * 1.15));
    items.push({
      id: 'carbon',
      category: 'Fuego',
      label: 'Carbón (o leña equivalente)',
      qtyText: `${carbonKg} kg`,
      emoji: '🪵',
    });

    // Pan y ensalada
    if (options.panEnsalada) {
      const panKg = roundQty(Math.max(0.5, totalAdults * 0.18 + kids * 0.1), 1);
      const ensaladaKg = roundQty(Math.max(0.5, totalAdults * 0.22 + kids * 0.12), 1);
      items.push({
        id: 'pan',
        category: 'Almacén / Verdulería',
        label: 'Pan (miñón / flautita)',
        qtyText: `${panKg} kg`,
        emoji: '🥖',
      });
      items.push({
        id: 'ensalada',
        category: 'Almacén / Verdulería',
        label: 'Ensalada (tomate, lechuga, cebolla)',
        qtyText: `${ensaladaKg} kg`,
        emoji: '🥗',
      });
    }

    // Bebidas con alcohol (solo adultos)
    if (options.alcohol && totalAdults > 0) {
      const cervezaL = roundQty(adultsNormal * 0.8 + adultsBig * 1.2, 1);
      const fernetBottles = Math.max(1, Math.ceil(totalAdults / 6));
      const cocaFernetL = roundQty(fernetBottles * 2.25, 2);
      items.push({
        id: 'cerveza',
        category: 'Escabio',
        label: 'Cerveza (latas o porrón)',
        qtyText: `${cervezaL} L`,
        emoji: '🍺',
      });
      items.push({
        id: 'fernet',
        category: 'Escabio',
        label: 'Fernet (botella 750ml)',
        qtyText: `${fernetBottles} u.`,
        emoji: '🥃',
      });
      items.push({
        id: 'coca-fernet',
        category: 'Escabio',
        label: 'Coca-Cola para el fernet',
        qtyText: `${cocaFernetL} L`,
        emoji: '🥤',
      });
    }

    // Gaseosas y agua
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
        label: 'Gaseosas y agua',
        qtyText: `${sinAlcoholL} L`,
        emoji: '💧',
      });
    }

    // Hielo
    if (options.hielo) {
      const bolsasHielo = Math.max(1, Math.ceil(totalPeople / 4));
      items.push({
        id: 'hielo',
        category: 'Extras',
        label: 'Hielo (bolsas de 3 kg)',
        qtyText: `${bolsasHielo} ${bolsasHielo === 1 ? 'bolsa' : 'bolsas'}`,
        emoji: '🧊',
      });
    }

    return items;
  }, [state.calc]);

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

  const copyShoppingListWhatsApp = () => {
    const { adultsNormal, adultsBig, kids, checkedItems } = state.calc;
    const total = adultsNormal + adultsBig + kids;
    if (total === 0) {
      showToast('Agregá al menos 1 comensal', 'error');
      return;
    }

    const lines = [
      '🐭 *no me robes ratón - Lista de compras*',
      `👥 Somos *${total}* (${adultsNormal} normales, ${adultsBig} buen comer, ${kids} niños)`,
      '',
      ...shoppingList.map((item) => {
        const done = checkedItems[item.id] ? '✅' : '⬜';
        return `${done} ${item.emoji} *${item.qtyText}* — ${item.label}`;
      }),
      '',
      '🔥 ¡Avísenme quién compra qué y carguen los tickets!',
    ];

    copyToClipboard(lines.join('\n'), '¡Lista copiada para WhatsApp!');
  };

  // ==================== LÓGICA PESTAÑA 2: GASTOS ====================
  const handleAddParticipant = (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      showToast('Escribí un nombre', 'error');
      return;
    }
    const exists = state.participants.some(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      showToast('Ya existe un participante con ese nombre', 'error');
      return;
    }

    const newPerson = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      drinksAlcohol: newDrinks,
      alias: newAlias.trim(),
    };

    setState((prev) => ({
      ...prev,
      participants: [...prev.participants, newPerson],
    }));
    setNewName('');
    setNewAlias('');
    setNewDrinks(true);
    showToast(`${trimmed} sumado a la juntada`);
  };

  const toggleParticipantAlcohol = (id) => {
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id ? { ...p, drinksAlcohol: !p.drinksAlcohol } : p
      ),
    }));
  };

  const saveParticipantAlias = (id) => {
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id ? { ...p, alias: editAliasValue.trim() } : p
      ),
    }));
    setEditingParticipantId(null);
    setEditAliasValue('');
    showToast('Alias actualizado');
  };

  const removeParticipant = (id) => {
    const hasExpenses = state.expenses.some((exp) => exp.payerId === id);
    if (hasExpenses) {
      showToast('Borrá o reasigná sus gastos antes de eliminarlo', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      participants: prev.participants.filter((p) => p.id !== id),
    }));
  };

  const handleSaveExpense = (e) => {
    e.preventDefault();
    const desc = expenseDesc.trim();
    const cleanAmount = Number(String(expenseAmount).replace(',', '.'));

    if (!desc) {
      showToast('Falta la descripción del gasto', 'error');
      return;
    }
    if (!cleanAmount || cleanAmount <= 0) {
      showToast('Ingresá un monto válido mayor a 0', 'error');
      return;
    }
    if (!expensePayerId) {
      showToast('Agregá un participante primero', 'error');
      return;
    }

    if (editingExpenseId) {
      setState((prev) => ({
        ...prev,
        expenses: prev.expenses.map((exp) =>
          exp.id === editingExpenseId
            ? {
                ...exp,
                description: desc,
                amount: Math.round(cleanAmount),
                payerId: expensePayerId,
                type: expenseType,
              }
            : exp
        ),
      }));
      setEditingExpenseId(null);
      showToast('Gasto actualizado');
    } else {
      const newExp = {
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: desc,
        amount: Math.round(cleanAmount),
        payerId: expensePayerId,
        type: expenseType,
      };
      setState((prev) => ({
        ...prev,
        expenses: [newExp, ...prev.expenses],
      }));
      showToast('Ticket guardado');
    }

    setExpenseDesc('');
    setExpenseAmount('');
    setExpenseType('general');
  };

  const startEditExpense = (exp) => {
    setEditingExpenseId(exp.id);
    setExpenseDesc(exp.description);
    setExpenseAmount(String(exp.amount));
    setExpensePayerId(exp.payerId);
    setExpenseType(exp.type);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditExpense = () => {
    setEditingExpenseId(null);
    setExpenseDesc('');
    setExpenseAmount('');
    setExpenseType('general');
  };

  const removeExpense = (id) => {
    if (editingExpenseId === id) cancelEditExpense();
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((exp) => exp.id !== id),
    }));
    showToast('Gasto eliminado');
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

    const balances = participants.map((p) => {
      const paid = expenses
        .filter((e) => e.payerId === p.id)
        .reduce((acc, e) => acc + e.amount, 0);
      const owes =
        generalShare +
        (p.drinksAlcohol || alcoholWarning ? alcoholShare : 0);
      return {
        ...p,
        paid,
        owes,
        net: paid - owes,
      };
    });

    // Algoritmo greedy de simplificación de deudas (mínima cantidad de transferencias)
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
      const roundedAmount = Math.round(amount);

      if (roundedAmount > 0) {
        transfers.push({
          fromId: debtor.id,
          fromName: debtor.name,
          toId: creditor.id,
          toName: creditor.name,
          toAlias: creditor.alias,
          amount: roundedAmount,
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
      costNoAlcohol,
      costWithAlcohol,
      drinkersCount,
      alcoholWarning,
      balances,
      transfers,
    };
  }, [state.participants, state.expenses]);

  const shareSummaryWhatsApp = () => {
    if (state.participants.length === 0) {
      showToast('No hay participantes cargados', 'error');
      return;
    }

    const lines = [
      '🐭 *no me robes ratón - Resumen de la juntada*',
      '',
      `💰 *Total gastado:* ${formatARS(settlement.totalSpent)}`,
    ];

    if (settlement.drinkersCount > 0 && settlement.totalAlcohol > 0) {
      lines.push(
        `🥩 *Sin alcohol:* ${formatARS(settlement.costNoAlcohol)} c/u`,
        `🍻 *Con alcohol:* ${formatARS(settlement.costWithAlcohol)} c/u`
      );
    } else if (state.participants.length > 0) {
      lines.push(`👤 *Por persona:* ${formatARS(settlement.costNoAlcohol)} c/u`);
    }

    lines.push('', '🧾 *Quién puso qué:*');
    settlement.balances.forEach((b) => {
      lines.push(`• ${b.name}: ${formatARS(b.paid)}`);
    });

    lines.push('', '💸 *Transferencias para saldar cuentas:*');
    if (settlement.transfers.length === 0) {
      lines.push('✨ ¡Están todos a mano! No hay transferencias pendientes.');
    } else {
      settlement.transfers.forEach((t) => {
        const aliasTxt = t.toAlias ? ` (Alias: \`${t.toAlias}\`)` : '';
        lines.push(`👉 *${t.fromName}* le transfiere *${formatARS(t.amount)}* a *${t.toName}*${aliasTxt}`);
      });
    }

    copyToClipboard(lines.join('\n'), '¡Resumen copiado para el grupo!');
  };

  // ==================== REINICIAR JUNTADA ====================
  const confirmReset = () => {
    setState(DEFAULT_STATE);
    localStorage.removeItem(STORAGE_KEY);
    setShowResetModal(false);
    setEditingExpenseId(null);
    setExpenseDesc('');
    setExpenseAmount('');
    showToast('Nueva juntada iniciada');
  };

  const completedCount = shoppingList.filter(
    (item) => state.calc.checkedItems[item.id]
  ).length;

  return (
    <div className="min-h-screen bg-[#121417] text-[#F3F4F6] flex flex-col items-center">
      {/* Contenedor ancho máximo tipo app móvil */}
      <div className="w-full max-w-md min-h-screen flex flex-col relative pb-24">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-[#121417]/95 backdrop-blur-md border-b border-[#2A2E37] px-4 py-3 safe-pt">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#1A1D23] border border-[#2A2E37] flex items-center justify-center text-xl shadow-sm">
                🐭
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-tight leading-tight text-[#F3F4F6]">
                  no me robes <span className="text-[#F97316]">ratón</span>
                </h1>
                <p className="text-[11px] text-gray-400">
                  Asados sin vueltas • Cuentas claras
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1A1D23] border border-[#2A2E37] text-xs font-semibold text-gray-300 active:scale-95 transition hover:border-[#F97316]/60"
              title="Nueva Juntada / Reiniciar"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Nueva</span>
            </button>
          </div>
        </header>

        {/* Toast flotante */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-sm pointer-events-none">
            <div
              className={`px-4 py-2.5 rounded-xl border shadow-lg text-sm font-semibold text-center flex items-center justify-center gap-2 ${
                toast.tone === 'error'
                  ? 'bg-[#1A1D23] border-[#EF4444] text-[#EF4444]'
                  : 'bg-[#1A1D23] border-[#10B981] text-[#10B981]'
              }`}
            >
              <span>{toast.message}</span>
            </div>
          </div>
        )}

        {/* Contenido principal por pestaña */}
        <main className="flex-1 px-4 pt-4 space-y-4">
          {/* ==================== PESTAÑA 1: CALCULADORA ==================== */}
          {state.activeTab === 'calc' && (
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
                    title: 'De buen comer',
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
                  { key: 'panEnsalada', label: 'Pan y Ensalada' },
                  { key: 'alcohol', label: 'Bebidas con alcohol (fernet / birra)' },
                  { key: 'gaseosas', label: 'Gaseosas / Agua' },
                  { key: 'hielo', label: 'Hielo' },
                ].map((opt) => {
                  const active = state.calc.options[opt.key];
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

              {/* Checklist de compras */}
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
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCheckedItem(item.id)}
                          className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition active:scale-[0.99] ${
                            checked
                              ? 'bg-[#121417]/60 border-[#2A2E37] opacity-60'
                              : 'bg-[#121417] border-[#2A2E37]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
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
                                  checked ? 'line-through text-gray-400' : 'text-[#F3F4F6]'
                                }`}
                              >
                                {item.label}
                              </p>
                              <p className="text-[11px] text-gray-500">{item.category}</p>
                            </div>
                          </div>
                          <span
                            className={`text-sm font-extrabold shrink-0 px-2.5 py-1 rounded-lg ${
                              checked
                                ? 'bg-[#1A1D23] text-gray-400'
                                : 'bg-[#F97316]/15 text-[#F97316]'
                            }`}
                          >
                            {item.qtyText}
                          </span>
                        </button>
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
                    Cargá el grupo y todos los tickets de la juntada
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-gray-400">Total acumulado</p>
                  <p className="text-base font-extrabold text-[#F97316]">
                    {formatARS(settlement.totalSpent)}
                  </p>
                </div>
              </div>

              {/* Formulario rápido de ticket */}
              <form
                onSubmit={handleSaveExpense}
                className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3"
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

                <div className="grid grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                    placeholder="Ej: Carnicería, Escabio..."
                    className="col-span-3 bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-3 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                  />
                  <div className="col-span-2 relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-400">
                      $
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      placeholder="0"
                      className="w-full bg-[#121417] border border-[#2A2E37] rounded-xl pl-7 pr-3 py-3 text-sm font-bold text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-gray-400 font-medium">¿Quién pagó?</label>
                  {state.participants.length === 0 ? (
                    <p className="text-xs text-[#EF4444]">
                      Agregá al menos un participante abajo para cargar gastos.
                    </p>
                  ) : (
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
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExpenseType('general')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                      expenseType === 'general'
                        ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                        : 'bg-[#121417] border-[#2A2E37] text-gray-400'
                    }`}
                  >
                    General (todos)
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpenseType('alcohol')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                      expenseType === 'alcohol'
                        ? 'bg-[#F97316]/15 border-[#F97316] text-[#F97316]'
                        : 'bg-[#121417] border-[#2A2E37] text-gray-400'
                    }`}
                  >
                    <Wine className="w-3.5 h-3.5" />
                    <span>Solo alcohol</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-[#F97316] text-[#121417] font-extrabold text-sm active:scale-[0.98] transition"
                >
                  {editingExpenseId ? 'Guardar cambios' : 'Agregar gasto'}
                </button>
              </form>

              {/* Gestión de participantes */}
              <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#F97316]" />
                  Participantes ({state.participants.length})
                </h3>

                <form onSubmit={handleAddParticipant} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Nombre (ej: Valen)"
                      className="bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                    />
                    <input
                      type="text"
                      value={newAlias}
                      onChange={(e) => setNewAlias(e.target.value)}
                      placeholder="Alias/CBU (opcional)"
                      className="bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2.5 text-sm text-[#F3F4F6] placeholder-gray-500 focus:outline-none focus:border-[#F97316]"
                    />
                  </div>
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
                      <span>{newDrinks ? 'Toma alcohol' : 'No toma alcohol'}</span>
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-[#F3F4F6] text-[#121417] text-xs font-extrabold active:scale-95 transition"
                    >
                      + Sumar
                    </button>
                  </div>
                </form>

                <div className="space-y-2 pt-1">
                  {state.participants.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-[#121417] border border-[#2A2E37] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{p.name}</p>
                          {editingParticipantId === p.id ? (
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
                          ) : (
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
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleParticipantAlcohol(p.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1 transition ${
                              p.drinksAlcohol
                                ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                                : 'bg-[#1A1D23] border-[#2A2E37] text-gray-400'
                            }`}
                          >
                            <Wine className="w-3 h-3" />
                            <span>{p.drinksAlcohol ? 'Toma' : 'No toma'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => removeParticipant(p.id)}
                            className="p-2 rounded-lg text-gray-500 hover:text-[#EF4444] active:scale-95"
                            aria-label={`Eliminar a ${p.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Listado de gastos */}
              <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-3">
                <h3 className="text-sm font-bold">
                  Tickets cargados ({state.expenses.length})
                </h3>

                {state.expenses.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-4">
                    Todavía no cargaron ningún ticket. ¡Arrancá arriba!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {state.expenses.map((exp) => {
                      const payer = state.participants.find((p) => p.id === exp.payerId);
                      return (
                        <div
                          key={exp.id}
                          className="p-3 rounded-xl bg-[#121417] border border-[#2A2E37] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold truncate">{exp.description}</p>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                  exp.type === 'alcohol'
                                    ? 'bg-[#F97316]/15 text-[#F97316]'
                                    : 'bg-[#2A2E37] text-gray-300'
                                }`}
                              >
                                {exp.type === 'alcohol' ? 'Alcohol' : 'Todos'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-400">
                              Pagó <span className="text-[#F3F4F6] font-semibold">{payer?.name || 'Desconocido'}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-sm font-extrabold text-[#F3F4F6] mr-1">
                              {formatARS(exp.amount)}
                            </span>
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
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* ==================== PESTAÑA 3: CUENTAS CLARAS ==================== */}
          {state.activeTab === 'summary' && (
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">¿Quién paga?</h2>
                <p className="text-xs text-gray-400">
                  Mínima cantidad de transferencias para quedar a mano
                </p>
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

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#2A2E37]">
                  <div className="bg-[#121417] border border-[#2A2E37] rounded-xl p-3">
                    <p className="text-[11px] text-gray-400">No toma alcohol</p>
                    <p className="text-base font-extrabold text-[#F3F4F6] mt-0.5">
                      {formatARS(settlement.costNoAlcohol)}
                    </p>
                  </div>
                  <div className="bg-[#121417] border border-[#2A2E37] rounded-xl p-3">
                    <p className="text-[11px] text-gray-400 flex items-center gap-1">
                      <Wine className="w-3 h-3 text-[#F97316]" /> Con alcohol
                    </p>
                    <p className="text-base font-extrabold text-[#F97316] mt-0.5">
                      {formatARS(settlement.costWithAlcohol)}
                    </p>
                  </div>
                </div>

                {settlement.alcoholWarning && (
                  <div className="p-2.5 rounded-xl bg-[#F97316]/10 border border-[#F97316]/40 flex items-start gap-2 text-xs text-[#F97316]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Hay gastos de alcohol cargados pero nadie está marcado como "Toma alcohol". Se dividió entre todos por ahora.
                    </span>
                  </div>
                )}
              </div>

              {/* Transferencias simplificadas */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold px-1">
                  Transferencias ({settlement.transfers.length})
                </h3>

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
                  settlement.transfers.map((t, idx) => (
                    <div
                      key={`${t.fromId}-${t.toId}-${idx}`}
                      className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="px-2.5 py-1 rounded-lg bg-[#EF4444]/15 text-[#EF4444] text-xs font-extrabold">
                            {t.fromName}
                          </span>
                          <ArrowRight className="w-4 h-4 text-gray-500 shrink-0" />
                          <span className="px-2.5 py-1 rounded-lg bg-[#10B981]/15 text-[#10B981] text-xs font-extrabold">
                            {t.toName}
                          </span>
                        </div>
                        <span className="text-lg font-black text-[#F3F4F6] shrink-0">
                          {formatARS(t.amount)}
                        </span>
                      </div>

                      <p className="text-xs text-gray-400">
                        <strong className="text-[#F3F4F6]">{t.fromName}</strong> le transfiere{' '}
                        <strong className="text-[#F97316]">{formatARS(t.amount)}</strong> a{' '}
                        <strong className="text-[#F3F4F6]">{t.toName}</strong>
                      </p>

                      {t.toAlias && (
                        <div className="flex items-center justify-between gap-2 bg-[#121417] border border-[#2A2E37] rounded-xl px-3 py-2">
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
                              copyToClipboard(t.toAlias, `Alias de ${t.toName} copiado`)
                            }
                            className="px-3 py-1.5 rounded-lg bg-[#1A1D23] border border-[#2A2E37] text-xs font-bold text-[#F97316] flex items-center gap-1.5 shrink-0 active:scale-95 transition"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Balance individual */}
              {settlement.balances.length > 0 && settlement.totalSpent > 0 && (
                <div className="bg-[#1A1D23] border border-[#2A2E37] rounded-2xl p-3.5 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Detalle por persona
                  </h3>
                  <div className="space-y-2">
                    {settlement.balances.map((b) => {
                      const isPositive = b.net >= 0.5;
                      const isNegative = b.net <= -0.5;
                      return (
                        <div
                          key={b.id}
                          className="flex items-center justify-between text-xs py-1.5 border-b border-[#2A2E37]/60 last:border-none"
                        >
                          <div>
                            <span className="font-bold text-sm text-[#F3F4F6]">{b.name}</span>
                            <p className="text-[11px] text-gray-400">
                              Puso {formatARS(b.paid)} • Le toca {formatARS(b.owes)}
                            </p>
                          </div>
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
                              ? `+${formatARS(b.net)}`
                              : isNegative
                                ? `-${formatARS(Math.abs(b.net))}`
                                : '$0'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Botón principal WhatsApp */}
              <button
                type="button"
                onClick={shareSummaryWhatsApp}
                className="w-full py-4 px-4 rounded-2xl bg-[#F97316] text-[#121417] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#F97316]/25 active:scale-[0.98] transition"
              >
                <Share2 className="w-5 h-5" />
                <span>Mandar resumen al grupo (WhatsApp)</span>
              </button>
            </section>
          )}
        </main>

        {/* Barra de navegación fija inferior */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-[#1A1D23]/95 backdrop-blur-md border-t border-[#2A2E37] px-2 pt-2 safe-pb">
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'calc', label: 'Calculadora', icon: Calculator },
              { id: 'expenses', label: 'Gastos', icon: Receipt },
              { id: 'summary', label: 'Cuentas', icon: Scale },
            ].map((tab) => {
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

      {/* Modal de confirmación para Nueva Juntada */}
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
                  Se borrarán los gastos y la lista actual para empezar de cero.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="py-3 rounded-xl bg-[#121417] border border-[#2A2E37] text-sm font-bold text-gray-300 active:scale-95 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmReset}
                className="py-3 rounded-xl bg-[#EF4444] text-white text-sm font-extrabold active:scale-95 transition"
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
