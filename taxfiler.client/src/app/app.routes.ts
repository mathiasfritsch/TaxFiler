import { Routes } from '@angular/router';

function getStartOfMonth(): string {
  const date = new Date();
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
  const year = firstDay.getFullYear();
  const month = (firstDay.getMonth() + 1).toString().padStart(2, '0');
  return `${year}-${month}`;
}

export const routes: Routes = [
  {
    path: '',
    redirectTo: `/transactions/${getStartOfMonth()}`,
    pathMatch: 'full'
  },
  {
    path: 'transactions/:yearMonth',
    loadComponent: () => import('./transactions/transactions.component').then(m => m.TransactionsComponent),
    title: 'Transaktionen'
  },
  {
    path: 'transactions/:yearMonth/:transactionId',
    loadComponent: () => import('./transactions/transactions.component').then(m => m.TransactionsComponent),
    title: 'Transaktionen'
  },
  {
    path: 'documents/:yearMonth',
    loadComponent: () => import('./documents/documents.component').then(m => m.DocumentsComponent),
    title: 'Dokumente'
  },
  {
    path: 'documents/:yearMonth/:documentId',
    loadComponent: () => import('./documents/documents.component').then(m => m.DocumentsComponent),
    title: 'Dokumente'
  },
  {
    path: 'accounts',
    redirectTo: `accounts/${getStartOfMonth()}`,
    pathMatch: 'full'
  },
  {
    path: 'accounts/:yearMonth',
    loadComponent: () => import('./accounts/accounts.component').then(m => m.AccountsComponent),
    title: 'Konten'
  },
  {
    path: 'known-businesses',
    loadComponent: () => import('./known-businesses/known-businesses.component').then(m => m.KnownBusinessesComponent),
    title: 'Bekannte Unternehmen'
  },
  {
    path: 'categories',
    loadComponent: () => import('./categories/categories.component').then(m => m.CategoriesComponent),
    title: 'Kategorien'
  },
  {
    path: 'migrations',
    loadComponent: () => import('./migrations/migrations.component').then(m => m.MigrationsComponent),
    title: 'Migrationen'
  },
];
