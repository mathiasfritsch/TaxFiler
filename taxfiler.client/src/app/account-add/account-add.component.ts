import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxButton } from '@gravionlabs/helix-ui';

@Component({
  selector: 'app-account-add',
  standalone: true,
  imports: [ReactiveFormsModule, HxInput, HxButton],
  templateUrl: './account-add.component.html',
  styleUrls: ['./account-add.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountAddComponent {
  accountFormGroup = new FormGroup({
    name: new FormControl('', Validators.required)
  });

  constructor(
    private dialogRef: MatDialogRef<AccountAddComponent>,
    private http: HttpClient
  ) {}

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (this.accountFormGroup.invalid) {
      return;
    }
    this.http.post('/api/accounts/addaccount', { name: this.accountFormGroup.value.name }).subscribe({
      next: () => this.dialogRef.close(true),
      error: error => console.error('There was an error!', error)
    });
  }
}
