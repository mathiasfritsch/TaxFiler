import { Component, Inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HxButton } from '@gravionlabs/helix-ui';
import { AutoAssignResult } from '../model/auto-assign-result';

@Component({
  selector: 'app-auto-assign-result-dialog',
  templateUrl: './auto-assign-result-dialog.component.html',
  styleUrls: ['./auto-assign-result-dialog.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HxButton]
})
export class AutoAssignResultDialogComponent {
  constructor(
    public dialogRef: MatDialogRef<AutoAssignResultDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public result: AutoAssignResult
  ) {}

  onClose(): void {
    this.dialogRef.close();
  }
}
