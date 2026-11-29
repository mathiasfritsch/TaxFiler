import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HxButton } from '@gravionlabs/helix-ui';

@Component({
  selector: 'app-migrations',
  imports: [HxButton],
  templateUrl: './migrations.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './migrations.component.css'
})
export class MigrationsComponent {
  readonly isRunning = signal(false);
  readonly result = signal<string | null>(null);
  readonly hasError = signal(false);

  constructor(private http: HttpClient) {}

  runMigrations() {
    this.isRunning.set(true);
    this.result.set(null);
    this.hasError.set(false);

    this.http.get('/api/DB/RunMigrations', { responseType: 'text' }).subscribe({
      next: (response) => {
        this.result.set(response);
        this.hasError.set(false);
        this.isRunning.set(false);
      },
      error: (error) => {
        this.result.set(error.error || 'An error occurred while running migrations');
        this.hasError.set(true);
        this.isRunning.set(false);
      }
    });
  }
}
