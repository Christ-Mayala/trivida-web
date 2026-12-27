'use client';

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { CURRENCY, TRANSACTION_TYPE_LABELS } from './constants';
import { formatDate, formatTransactionAmount } from './format';
import type { ActivityRecette, Transaction } from './types';

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const isIncome = (t: Transaction) =>
  t.type === 'revenu' || t.type === 'loan_in' || t.type === 'loan_repayment_received';

const transactionRows = (transactions: Transaction[]) =>
  [...transactions]
    .sort((a, b) => b.date - a.date)
    .map((t) => [
      formatDate(t.date),
      TRANSACTION_TYPE_LABELS[t.type]?.label || t.type,
      isIncome(t) ? 'Entrée' : 'Sortie',
      t.category,
      t.amount,
      t.description || '',
      t.items || '',
    ]);

const pdfHeader = (doc: jsPDF, title: string, subtitle: string, userName: string) => {
  doc.setFillColor(0, 107, 77);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Trivida', 14, 12);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 14, 19);
  doc.setTextColor(60, 60, 60);
  doc.setFontSize(9);
  doc.text(`Période : ${subtitle}`, 14, 36);
  doc.text(`Utilisateur : ${userName}`, 14, 41);
  doc.text(`Édité le ${new Date().toLocaleDateString('fr-FR')}`, 150, 41);
};

export const exportTransactionsToPDF = (
  transactions: Transaction[],
  periodLabel: string,
  userName = 'Utilisateur',
  currencySymbol: string = CURRENCY,
) => {
  const doc = new jsPDF();
  pdfHeader(doc, 'Relevé des transactions', periodLabel, userName);

  const income = transactions.filter(isIncome).reduce((s, t) => s + t.amount, 0);
  const expense = transactions.filter((t) => !isIncome(t)).reduce((s, t) => s + t.amount, 0);

  doc.setFillColor(243, 245, 244);
  doc.roundedRect(14, 46, 182, 16, 3, 3, 'F');
  doc.setFontSize(9);
  doc.setTextColor(67, 72, 70);
  doc.text(`Total entrées : ${formatTransactionAmount(income, currencySymbol)}`, 20, 56);
  doc.text(`Total sorties : ${formatTransactionAmount(expense, currencySymbol)}`, 82, 56);
  doc.text(`Solde : ${formatTransactionAmount(income - expense, currencySymbol)}`, 144, 56);

  autoTable(doc, {
    startY: 68,
    head: [['Date', 'Type', 'Sens', 'Catégorie', `Montant (${currencySymbol})`, 'Description']],
    body: transactionRows(transactions).map((r) => [
      r[0],
      r[1],
      r[2],
      r[3],
      formatTransactionAmount(Number(r[4]), currencySymbol),
      r[5],
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 107, 77], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 249] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`trivida-transactions-${periodLabel.replace(/[^\w-]+/g, '_')}.pdf`);
};

export const exportTransactionsToExcel = (
  transactions: Transaction[],
  periodLabel: string,
  currencySymbol: string = CURRENCY,
) => {
  const rows = transactionRows(transactions).map((r) => ({
    Date: r[0],
    Type: r[1],
    Sens: r[2],
    'Catégorie': r[3],
    [`Montant (${currencySymbol})`]: r[4],
    'Description/Notes': r[5],
    'Détails (Items)': r[6],
  }));
  const summary = [
    { Indicateur: 'Période', Valeur: periodLabel },
    { Indicateur: 'Entrées', Valeur: transactions.filter(isIncome).reduce((s, t) => s + t.amount, 0) },
    { Indicateur: 'Sorties', Valeur: transactions.filter((t) => !isIncome(t)).reduce((s, t) => s + t.amount, 0) },
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 12 }, { wch: 18 }, { wch: 8 }, { wch: 18 }, { wch: 16 }, { wch: 30 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Résumé');
  XLSX.writeFile(wb, `trivida-transactions-${periodLabel.replace(/[^\w-]+/g, '_')}.xlsx`);
};

export const exportTransactionsToCSV = (
  transactions: Transaction[],
  periodLabel: string,
  currencySymbol: string = CURRENCY,
) => {
  const headers = ['Date', 'Type', 'Sens', `Catégorie`, `Montant (${currencySymbol})`, 'Description/Notes', 'Détails (Items)'];
  const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""').replace(/[\r\n;]/g, ' ')}"`;
  const rows = [
    headers.map(csvCell).join(';'),
    ...transactionRows(transactions).map((r) => r.map(csvCell).join(';')),
  ].join('\n');
  downloadBlob(new Blob([`\uFEFF${rows}`], { type: 'text/csv;charset=utf-8' }), `trivida-transactions-${periodLabel.replace(/[^\w-]+/g, '_')}.csv`);
};

export const exportActivityHistoryToPDF = (
  activity: { name: string; type: string },
  history: ActivityRecette[],
  currencySymbol: string = CURRENCY,
) => {
  const doc = new jsPDF();
  pdfHeader(doc, `Journal des recettes — ${activity.name}`, `Activité ${activity.type}`, 'Utilisateur');
  const total = history.reduce((s, r) => s + r.amount, 0);
  doc.setFontSize(10);
  doc.setTextColor(0, 107, 77);
  doc.text(`Recettes cumulées : ${formatTransactionAmount(total, currencySymbol)} (${history.length} entrée(s))`, 14, 56);
  autoTable(doc, {
    startY: 62,
    head: [['Date', 'Montant', 'Notes']],
    body: [...history]
      .sort((a, b) => b.date - a.date)
      .map((r) => [formatDate(r.date), formatTransactionAmount(r.amount, currencySymbol), r.notes || '']),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 107, 77], textColor: 255 },
    margin: { left: 14, right: 14 },
  });
  doc.save(`trivida-activite-${activity.name.replace(/[^\w-]+/g, '_')}.pdf`);
};
