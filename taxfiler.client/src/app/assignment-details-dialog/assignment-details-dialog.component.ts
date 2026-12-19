import { Component, Inject, ChangeDetectionStrategy, OnInit, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { HxButton, HxDialogRef, HX_DIALOG_DATA } from '@gravionlabs/helix-ui';

@Component({
  selector: 'app-assignment-details-dialog',
  templateUrl: './assignment-details-dialog.component.html',
  styleUrls: ['./assignment-details-dialog.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HxButton, DatePipe, DecimalPipe, PercentPipe]
})
export class AssignmentDetailsDialogComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly decisions = signal<any[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);

  constructor(
    public dialogRef: HxDialogRef,
    @Inject(HX_DIALOG_DATA) public transaction: any
  ) {}

  ngOnInit(): void {
    this.http.get<any[]>(`/api/transactions/GetAssignmentDecisions/${this.transaction.id}`).subscribe({
      next: rows => {
        this.decisions.set(rows ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  onClose(): void {
    this.dialogRef.close();
  }
}
