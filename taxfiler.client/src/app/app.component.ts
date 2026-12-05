import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, inject } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { HelixAppLayout } from '@gravionlabs/helix-shell';
import type { HelixRouteMenuItem } from '@gravionlabs/helix-shell';
import { SearchService } from './search.service';

function getStartOfMonth(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  return `${year}-${month}`;
}

function extractYearMonth(url: string): string | null {
  const match = url.match(/\/(transactions|documents|accounts)\/(\d{4}-\d{2})/);
  return match ? match[2] : null;
}

function buildMenu(yearMonth: string): HelixRouteMenuItem[] {
  return [
    { label: 'Transaktionen', icon: 'pi pi-list', path: 'transactions', routerLink: ['/transactions', yearMonth] },
    { label: 'Dokumente', icon: 'pi pi-file', path: 'documents', routerLink: ['/documents', yearMonth] },
    { label: 'Konten', icon: 'pi pi-wallet', path: 'accounts', routerLink: ['/accounts', yearMonth] },
    { label: 'Unternehmen', icon: 'pi pi-building', path: 'known-businesses', routerLink: ['/known-businesses'] },
    { label: 'Kategorien', icon: 'pi pi-tags', path: 'categories', routerLink: ['/categories'] },
    { label: 'Migrationen', icon: 'pi pi-database', path: 'migrations', routerLink: ['/migrations'] },
  ];
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HelixAppLayout]
})
export class AppComponent implements OnInit {
  menu: HelixRouteMenuItem[] = buildMenu(getStartOfMonth());

  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly searchService = inject(SearchService);

  ngOnInit(): void {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      const yearMonth = extractYearMonth(event.urlAfterRedirects);
      if (yearMonth) {
        this.menu = buildMenu(yearMonth);
        this.cdr.markForCheck();
      }
    });
  }

  onSearch(text: string): void {
    this.searchService.setSearchText(text);
  }
}
