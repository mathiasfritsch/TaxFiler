import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ICellRendererAngularComp } from 'ag-grid-angular';
import { ICellRendererParams } from 'ag-grid-community';

export interface ActionsCellParams extends ICellRendererParams {
  onEdit: (data: any) => void;
  onParse?: (data: any, component: ActionsCellRendererComponent) => void;
  onPreview?: (data: any) => void;
  downloadUrl?: (id: number) => string;
  onDelete: (data: any, component: ActionsCellRendererComponent) => void;
}

@Component({
  selector: 'app-actions-cell-renderer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="actions-cell">
      <button class="icon-btn" title="Bearbeiten" data-id="button-edit" (click)="onEdit()">
        <i class="pi pi-pencil"></i>
      </button>
      @if (showParse) {
        <button class="icon-btn" title="Parsen" (click)="onParse()" [disabled]="!parseEnabled">
          <i class="pi pi-bolt"></i>
        </button>
      }
      @if (showPreview) {
        <button class="icon-btn" title="Vorschau" (click)="onPreview()">
          <i class="pi pi-eye"></i>
        </button>
      }
      @if (showDownload) {
        <a class="icon-btn" title="Herunterladen" [href]="downloadHref" target="_blank">
          <i class="pi pi-download"></i>
        </a>
      }
      <button class="icon-btn" title="Löschen" data-id="button-delete" (click)="onDelete()" [disabled]="!deleteEnabled">
        <i class="pi pi-trash"></i>
      </button>
    </div>
  `,
  styles: [`
    .actions-cell {
      display: flex;
      align-items: center;
      gap: 4px;
      height: 100%;
    }
    .icon-btn {
      background: none;
      border: none;
      cursor: pointer;
      padding: 4px 6px;
      border-radius: 4px;
      color: var(--h-primary-600, #1976d2);
      font-size: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      transition: background-color 0.15s;
    }
    .icon-btn:hover:not(:disabled) {
      background-color: var(--h-primary-50, #e3f2fd);
    }
    .icon-btn:disabled {
      color: var(--h-grey-400, #bdbdbd);
      cursor: not-allowed;
    }
    .icon-btn .pi {
      font-size: 14px;
    }
  `]
})
export class ActionsCellRendererComponent implements ICellRendererAngularComp {
  private params!: ActionsCellParams;
  parseEnabled = true;
  deleteEnabled = true;
  downloadHref = '';
  showParse = false;
  showPreview = false;
  showDownload = false;

  agInit(params: ActionsCellParams): void {
    this.params = params;
    this.showParse = !!params.onParse;
    this.showPreview = !!params.onPreview;
    this.showDownload = !!params.downloadUrl;
    if (params.downloadUrl) {
      this.downloadHref = params.downloadUrl(params.data?.id);
    }
  }

  refresh(_params: ICellRendererParams): boolean {
    return false;
  }

  onEdit(): void {
    this.params.onEdit(this.params.data);
  }

  onParse(): void {
    if (!this.params.onParse) {
      return;
    }
    this.parseEnabled = false;
    this.params.onParse(this.params.data, this);
  }

  onPreview(): void {
    this.params.onPreview?.(this.params.data);
  }

  onDelete(): void {
    this.deleteEnabled = false;
    this.params.onDelete(this.params.data, this);
  }
}
