import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SearchService {
  readonly searchText = signal('');

  setSearchText(text: string): void {
    this.searchText.set(text);
  }
}
