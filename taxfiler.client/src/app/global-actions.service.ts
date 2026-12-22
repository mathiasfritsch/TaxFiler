import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { Subject, firstValueFrom } from 'rxjs';
import { AutoAssignResult } from './model/auto-assign-result';

export type ActionNotificationKind = 'success' | 'error' | 'info';

export interface ActionNotificationLink {
  label: string;
  commands: string[];
}

export interface ActionNotification {
  id: string;
  message: string;
  kind: ActionNotificationKind;
  /** Page showing the data the action changed; offered to the user, never opened automatically. */
  link?: ActionNotificationLink;
}

function getStartOfMonth(): string {
  const date = new Date();
  return `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class GlobalActionsService {
  readonly yearMonth = signal<string>(getStartOfMonth());

  readonly autoAssignBusy = signal(false);
  readonly uploadBusy = signal(false);
  readonly parseAllBusy = signal(false);
  readonly syncBusy = signal(false);

  readonly notifications = signal<ActionNotification[]>([]);

  /** Emitted when the globally available transaction actions changed data. */
  readonly transactionsRefresh$ = new Subject<void>();
  /** Emitted when the globally available document actions changed data. */
  readonly documentsRefresh$ = new Subject<void>();

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router
  ) {}

  navigateToMonth(yearMonth: string): void {
    this.yearMonth.set(yearMonth);

    const url = this.router.url;
    const match = url.match(/\/(transactions|documents|accounts)\/\d{4}-\d{2}/);
    if (match) {
      this.router.navigate([`/${match[1]}/${yearMonth}`]);
    } else {
      this.router.navigate([`/transactions/${yearMonth}`]);
    }
  }

  shiftMonth(offset: number): void {
    const [year, month] = this.yearMonth().split('-').map(Number);
    const date = new Date(year, month - 1 + offset, 1);
    this.navigateToMonth(
      `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`
    );
  }

  async autoAssignDocuments(): Promise<void> {
    if (this.autoAssignBusy()) {
      return;
    }
    const yearMonth = this.yearMonth();
    this.autoAssignBusy.set(true);
    try {
      const url = `/api/transactions/auto-assign?yearMonth=${yearMonth}`;
      const result = await firstValueFrom(this.http.post<AutoAssignResult>(url, {}));
      const errorHint = result.errors.length > 0 ? `, ${result.errors.length} Fehler` : '';
      this.notify(
        'auto-assign',
        `Auto-Assign: ${result.assignedCount} zugeordnet, ${result.skippedCount} übersprungen${errorHint}`,
        result.errors.length > 0 ? 'error' : 'success',
        this.transactionsLink(yearMonth)
      );
      this.transactionsRefresh$.next();
      // Assignments also change the connected state shown in the documents list.
      this.documentsRefresh$.next();
    } catch (error) {
      console.error('Error during auto-assignment:', error);
      this.notify('auto-assign', 'Auto-Assign fehlgeschlagen', 'error');
    } finally {
      this.autoAssignBusy.set(false);
    }
  }

  downloadReport(): void {
    const url = `/api/transactions/downloadExcel?yearMonth=${this.yearMonth()}`;
    window.location.href = url;
    this.notify('download-report', 'Report wird heruntergeladen', 'info');
  }

  async uploadFile(file: File): Promise<void> {
    if (this.uploadBusy()) {
      return;
    }
    this.uploadBusy.set(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const headers = new HttpHeaders();
      headers.append('Content-Type', 'multipart/form-data');

      await firstValueFrom(this.http.post('/api/transactions/upload', formData, { headers }));
      this.notify('upload', 'Datei hochgeladen', 'success', this.transactionsLink(this.yearMonth()));
      this.transactionsRefresh$.next();
    } catch (error) {
      console.error('There was an error uploading the file!', error);
      this.notify('upload', 'Upload fehlgeschlagen', 'error');
    } finally {
      this.uploadBusy.set(false);
    }
  }

  async parseAll(): Promise<void> {
    const yearMonth = this.yearMonth();
    if (this.parseAllBusy() || !yearMonth) {
      return;
    }
    this.parseAllBusy.set(true);
    try {
      const response: any = await firstValueFrom(
        this.http.post(`/api/documents/parseall/${yearMonth}`, {})
      );
      const count = response?.value ?? response?.Value;
      this.notify(
        'parse-all',
        typeof count === 'number' ? `Alle Dokumente geparst (${count})` : 'Alle Dokumente geparst',
        'success',
        this.documentsLink(yearMonth)
      );
      this.documentsRefresh$.next();
    } catch (error) {
      console.error('There was an error parsing the documents!', error);
      this.notify('parse-all', 'Parsen fehlgeschlagen', 'error');
    } finally {
      this.parseAllBusy.set(false);
    }
  }

  async syncFromGoogleDrive(): Promise<void> {
    const yearMonth = this.yearMonth();
    if (this.syncBusy() || !yearMonth) {
      return;
    }
    this.syncBusy.set(true);
    try {
      await firstValueFrom(this.http.post(`/api/documents/syncfiles/${yearMonth}`, {}));
      this.notify('sync', 'Google Drive synchronisiert', 'success', this.documentsLink(yearMonth));
      this.documentsRefresh$.next();
    } catch (error) {
      console.error('There was an error syncing from Google Drive!', error);
      this.notify('sync', 'Google-Drive-Synchronisierung fehlgeschlagen', 'error');
    } finally {
      this.syncBusy.set(false);
    }
  }

  dismissNotification(id: string): void {
    this.notifications.update(list => list.filter(notification => notification.id !== id));
  }

  private transactionsLink(yearMonth: string): ActionNotificationLink {
    return { label: 'Transaktionen anzeigen', commands: ['/transactions', yearMonth] };
  }

  private documentsLink(yearMonth: string): ActionNotificationLink {
    return { label: 'Dokumente anzeigen', commands: ['/documents', yearMonth] };
  }

  private notify(
    id: string,
    message: string,
    kind: ActionNotificationKind,
    link?: ActionNotificationLink
  ): void {
    this.notifications.update(list => {
      const next = list.filter(notification => notification.id !== id);
      return [{ id, message, kind, link }, ...next].slice(0, 5);
    });
  }
}
