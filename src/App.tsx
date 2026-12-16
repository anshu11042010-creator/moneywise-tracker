import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AnalyticsView } from './components/AnalyticsView';
import { AppShell } from './components/AppShell';
import { CoachView } from './components/CoachView';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { GoalsView } from './components/GoalsView';
import { SettingsView } from './components/SettingsView';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import type { NavTab, Transaction, TransactionType } from './types/finance';

function MoneyWiseApp() {
  const { clearDemoData } = useFinance();

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [defaultTxType, setDefaultTxType] = useState<TransactionType>('expense');
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  const openNewTransaction = (type: TransactionType = 'expense') => {
    setEditingTx(null);
    setDefaultTxType(type);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setDefaultTxType(tx.type);
    setTxModalOpen(true);
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab} onOpenNewTransaction={() => openNewTransaction('expense')}>
      <div className="relative min-h-[520px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{
              duration: typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {activeTab === 'dashboard' && (
              <DashboardView
                onNavigate={setActiveTab}
                onAddTransaction={openNewTransaction}
                onEditTransaction={openEditTransaction}
                onRequestClearDemo={() => setConfirmClearDemo(true)}
              />
            )}
            {activeTab === 'transactions' && (
              <TransactionsView
                onAddTransaction={() => openNewTransaction('expense')}
                onEditTransaction={openEditTransaction}
              />
            )}
            {activeTab === 'goals' && <GoalsView />}
            {activeTab === 'analytics' && <AnalyticsView />}
            {activeTab === 'coach' && <CoachView />}
            {activeTab === 'settings' && <SettingsView />}
          </motion.div>
        </AnimatePresence>
      </div>

      <TransactionModal
        open={txModalOpen}
        editingTransaction={editingTx}
        defaultType={defaultTxType}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
      />

      <ConfirmModal
        open={confirmClearDemo}
        title="Clear Kabir's Demo Data?"
        description="This removes only the sample demo records while preserving any transactions or goals you added yourself."
        confirmLabel="Clear Demo Data"
        tone="warning"
        onConfirm={() => {
          clearDemoData();
          setConfirmClearDemo(false);
        }}
        onCancel={() => setConfirmClearDemo(false)}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <FinanceProvider>
      <MoneyWiseApp />
    </FinanceProvider>
  );
}
