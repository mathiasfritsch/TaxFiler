import { Component, Inject, ChangeDetectionStrategy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { NgIf } from '@angular/common';
import { HxButton, HxDialogRef, HX_DIALOG_DATA } from '@gravionlabs/helix-ui';

export interface DocumentPreviewData {
  id: number;
  name: string;
}

@Component({
  selector: 'app-document-preview',
  templateUrl: './document-preview.component.html',
  styleUrls: ['./document-preview.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIf, HxButton],
})
export class DocumentPreviewComponent {
  readonly previewUrl: SafeResourceUrl;
  readonly isImage: boolean;
  readonly rawUrl: string;

  constructor(
    public dialogRef: HxDialogRef,
    @Inject(HX_DIALOG_DATA) public data: DocumentPreviewData,
    private sanitizer: DomSanitizer,
  ) {
    this.rawUrl = `/api/documents/PreviewDocument/${data.id}`;
    this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.rawUrl);
    const ext = (data.name ?? '').split('.').pop()?.toLowerCase() ?? '';
    this.isImage = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext);
  }

  close(): void {
    this.dialogRef.close();
  }
}
