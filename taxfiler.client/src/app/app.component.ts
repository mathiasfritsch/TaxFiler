import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { HelixAppLayout } from '@gravionlabs/helix-shell';
import type { HelixRouteMenuItem } from '@gravionlabs/helix-shell';
import { SearchService } from './search.service';

function getStartOfMonth(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  return `${year}-${month}`;
}

const MENU: HelixRouteMenuItem[] = [
  { label: 'Transaktionen', icon: 'pi pi-list', routerLink: ['/transactions', getStartOfMonth()] },
  { label: 'Dokumente', icon: 'pi pi-file', routerLink: ['/documents', getStartOfMonth()] },
  { label: 'Konten', icon: 'pi pi-wallet', routerLink: ['/accounts', getStartOfMonth()] },
  { label: 'Unternehmen', icon: 'pi pi-building', routerLink: ['/known-businesses'] },
  { label: 'Kategorien', icon: 'pi pi-tags', routerLink: ['/categories'] },
  { label: 'Migrationen', icon: 'pi pi-database', routerLink: ['/migrations'] },
];

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HelixAppLayout]
})
export class AppComponent {
  readonly menu = MENU;
  private readonly searchService = inject(SearchService);

  onSearch(text: string): void {
    this.searchService.setSearchText(text);
  }
}
