import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { ICellRendererAngularComp } from 'ag-grid-angular';
import { ICellRendererParams } from 'ag-grid-community';
import { HxButton } from '@gravionlabs/helix-ui';

@Component({
  selector: 'app-button-cell-renderer',
  standalone: true,
  imports: [HxButton],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <button hx-button variant="text" size="small" (click)="onClick($event)" [disabled]="!enabled" [attr.data-id]="dataId || null">{{ buttonText }}</button>`
})
export class ButtonCellRendererComponent implements ICellRendererAngularComp {
  private params: any;
  @Input() onClickCallback: ((data: any, button: any) => void) | undefined;
  @Input() buttonText: string | undefined;
  @Input() enabled: boolean | undefined = true;
  @Input() dataId: string | undefined;

  agInit(params: any): void {
    this.params = params;
    this.onClickCallback = params.onClickCallback;
    this.buttonText = params.buttonText;
    this.enabled = params.enabled;
    this.dataId = params.dataId;
  }

  refresh(_params: ICellRendererParams): boolean {
    return false;
  }

  onClick($event: any): void {
    if (this.onClickCallback) {
      this.onClickCallback(this.params.data, this);
    }
  }
}
