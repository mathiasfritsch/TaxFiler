import { Routes } from '@angular/router';
import { TransactionsComponent } from './transactions/transactions.component';
import { DocumentsComponent } from "./documents/documents.component";
import { AccountsComponent } from './accounts/accounts.component';
import { MigrationsComponent } from './migrations/migrations.component';
import { KnownBusinessesComponent } from './known-businesses/known-businesses.component';
import { CategoriesComponent } from './categories/categories.component';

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
    component: TransactionsComponent,
    title: 'Transaktionen'
  },
  {
    path: 'transactions/:yearMonth/:transactionId',
    component: TransactionsComponent,
    title: 'Transaktionen'
  },
  {
    path: 'documents/:yearMonth',
    component: DocumentsComponent,
    title: 'Dokumente'
  },
  {
    path: 'documents/:yearMonth/:documentId',
    component: DocumentsComponent,
    title: 'Dokumente'
  },
  {
    path: 'accounts',
    redirectTo: `accounts/${getStartOfMonth()}`,
    pathMatch: 'full'
  },
  {
    path: 'accounts/:yearMonth',
    component: AccountsComponent,
    title: 'Konten'
  },
  {
    path: 'known-businesses',
    component: KnownBusinessesComponent,
    title: 'Bekannte Unternehmen'
  },
  {
    path: 'categories',
    component: CategoriesComponent,
    title: 'Kategorien'
  },
  {
    path: 'migrations',
    component: MigrationsComponent,
    title: 'Migrationen'
  },
];
