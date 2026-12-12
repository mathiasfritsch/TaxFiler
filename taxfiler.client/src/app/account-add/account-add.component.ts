import { Component, ChangeDetectionStrategy, Inject, Optional } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxButton, HxDialogRef, HX_DIALOG_DATA } from '@gravionlabs/helix-ui';
import { Account } from '../model/account';

export interface AccountDialogData {
  account?: Account;
}

@Component({
  selector: 'app-account-add',
  standalone: true,
  imports: [ReactiveFormsModule, HxInput, HxButton],
  templateUrl: './account-add.component.html',
  styleUrls: ['./account-add.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountAddComponent {
  readonly isEditing: boolean;
  private readonly accountId: number | undefined;

  accountFormGroup = new FormGroup({
    name: new FormControl('', Validators.required)
  });

  constructor(
    private dialogRef: HxDialogRef,
    private http: HttpClient,
    @Optional() @Inject(HX_DIALOG_DATA) data?: AccountDialogData
  ) {
    this.isEditing = !!data?.account;
    this.accountId = data?.account?.id;
    this.accountFormGroup.setValue({ name: data?.account?.name ?? '' });
  }

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (this.accountFormGroup.invalid) {
      return;
    }

    const name = this.accountFormGroup.value.name;

    const request = this.isEditing
      ? this.http.post('/api/accounts/updateaccount', { id: this.accountId, name })
      : this.http.post('/api/accounts/addaccount', { name });

    request.subscribe({
      next: () => this.dialogRef.close(true),
      error: error => console.error('There was an error!', error)
    });
  }
}
