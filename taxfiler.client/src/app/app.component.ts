import { Component, ChangeDetectionStrategy, OnInit, computed, inject, viewChild, TemplateRef, ElementRef } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { HelixAppLayout, HELIX_DEFAULT_TOPBAR_ACTIONS, defineTopbarActions } from '@gravionlabs/helix-shell';
import type { HelixRouteMenuItem, HelixTopbarActionConfig } from '@gravionlabs/helix-shell';
import { HxButton } from '@gravionlabs/helix-ui';
import { SearchService } from './search.service';
import { GlobalActionsService } from './global-actions.service';

function extractYearMonth(url: string): string | null {
  const match = url.match(/\/(transactions|documents|accounts)\/(\d{4}-\d{2})/);
  return match ? match[2] : null;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HelixAppLayout, HxButton]
})
export class AppComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly searchService = inject(SearchService);
  private readonly actions = inject(GlobalActionsService);

  readonly yearMonth = this.actions.yearMonth;

  private readonly monthSelector = viewChild<TemplateRef<unknown>>('monthSelector');
  private readonly uploadInput = viewChild<ElementRef<HTMLInputElement>>('uploadInput');

  readonly menu = computed<HelixRouteMenuItem[]>(() => {
    const yearMonth = this.yearMonth();

    const navItems: HelixRouteMenuItem[] = [
      { label: 'Transaktionen', icon: 'pi pi-list', path: 'transactions', routerLink: ['/transactions', yearMonth] },
      { label: 'Dokumente', icon: 'pi pi-file', path: 'documents', routerLink: ['/documents', yearMonth] },
      { label: 'Konten', icon: 'pi pi-wallet', path: 'accounts', routerLink: ['/accounts', yearMonth] },
      { label: 'Unternehmen', icon: 'pi pi-building', path: 'known-businesses', routerLink: ['/known-businesses'] },
      { label: 'Kategorien', icon: 'pi pi-tags', path: 'categories', routerLink: ['/categories'] },
      { label: 'Migrationen', icon: 'pi pi-database', path: 'migrations', routerLink: ['/migrations'] },
    ];

    const actionItems: HelixRouteMenuItem[] = [
      {
        label: this.actions.autoAssignBusy() ? 'Auto-Assign läuft…' : 'Dokumente automatisch zuordnen',
        icon: 'pi pi-link',
        command: () => this.actions.autoAssignDocuments(),
        disabled: this.actions.autoAssignBusy(),
      },
      {
        label: 'Report herunterladen',
        icon: 'pi pi-download',
        command: () => this.actions.downloadReport(),
      },
      {
        label: this.actions.uploadBusy() ? 'Upload läuft…' : 'Transaktionen hochladen',
        icon: 'pi pi-upload',
        command: () => this.uploadInput()?.nativeElement.click(),
        disabled: this.actions.uploadBusy(),
      },
      {
        label: this.actions.parseAllBusy() ? 'Parse läuft…' : 'Alle Dokumente parsen',
        icon: 'pi pi-bolt',
        command: () => this.actions.parseAll(),
        disabled: this.actions.parseAllBusy(),
      },
      {
        label: this.actions.syncBusy() ? 'Synchronisiere…' : 'Google Drive synchronisieren',
        icon: 'pi pi-refresh',
        command: () => this.actions.syncFromGoogleDrive(),
        disabled: this.actions.syncBusy(),
      },
    ];

    for (const notification of this.actions.notifications()) {
      actionItems.push({
        label: notification.message,
        icon: notification.kind === 'success'
          ? 'pi pi-check-circle'
          : notification.kind === 'error'
            ? 'pi pi-exclamation-circle'
            : 'pi pi-info-circle',
      });
    }

    return [
      ...navItems,
      { label: 'Aktionen', icon: 'pi pi-play', items: actionItems },
    ];
  });

  readonly topbarActions = computed<HelixTopbarActionConfig[]>(() => {
    const template = this.monthSelector();
    if (!template) {
      return [...HELIX_DEFAULT_TOPBAR_ACTIONS];
    }
    return defineTopbarActions(HELIX_DEFAULT_TOPBAR_ACTIONS, [
      { action: { id: 'month-selector', template }, position: 'end', order: -1 },
    ]);
  });

  ngOnInit(): void {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      const yearMonth = extractYearMonth(event.urlAfterRedirects);
      if (yearMonth) {
        this.actions.yearMonth.set(yearMonth);
      }
    });
  }

  shiftMonth(offset: number): void {
    this.actions.shiftMonth(offset);
  }

  onMonthInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    if (value) {
      this.actions.navigateToMonth(value);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.actions.uploadFile(file);
    }
    input.value = '';
  }

  onSearch(text: string): void {
    this.searchService.setSearchText(text);
  }
}
