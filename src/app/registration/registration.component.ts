import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RegistrationService, RegistrationRequest, ExcelImportResponse } from './registration.service';

@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './registration.component.html',
  styleUrls: ['./registration.component.css']
})
export class RegistrationComponent {
  private readonly fb = inject(FormBuilder);
  private readonly registrationService = inject(RegistrationService);

  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly submitSuccess = signal<string | null>(null);
  
  // Excel import signals
  readonly importing = signal(false);
  readonly importError = signal<string | null>(null);
  readonly importSuccess = signal<string | null>(null);
  readonly selectedFile = signal<File | null>(null);
  readonly importResult = signal<ExcelImportResponse['data'] | null>(null);

  readonly form = this.fb.group({
    title: this.fb.control<'Mr' | 'Miss' | ''>('', { validators: [Validators.required] }),
    name: this.fb.control('', { validators: [Validators.required, Validators.minLength(2)] }),
    address: this.fb.control('', { validators: [Validators.required, Validators.minLength(5)] }),
    email: this.fb.control('', { validators: [Validators.required, Validators.email] }),
    phoneNumber: this.fb.control('', { validators: [Validators.required, Validators.pattern(/^\+?[0-9\-\s]{7,15}$/)] }),
    city: this.fb.control('', { validators: [Validators.required] }),
    country: this.fb.control('', { validators: [Validators.required] }),
  });

  readonly canSubmit = computed(() => this.form.valid && !this.submitting());

  submit(): void {
    this.submitError.set(null);
    this.submitSuccess.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const payload: RegistrationRequest = this.form.getRawValue() as RegistrationRequest;
    this.submitting.set(true);
    this.registrationService.register(payload).subscribe({
      next: (res) => {
        this.submitSuccess.set(`Registered successfully with id ${res.data.id}`);
        this.form.reset();
        this.submitting.set(false);
      },
      error: (err: any) => {
        this.submitError.set(err?.error?.message ?? 'Failed to register');
        this.submitting.set(false);
      },
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.selectedFile.set(file);
      this.importError.set(null);
      this.importSuccess.set(null);
      this.importResult.set(null);
    }
  }

  importExcel(): void {
    const file = this.selectedFile();
    if (!file) {
      this.importError.set('Please select a file');
      return;
    }

    this.importing.set(true);
    this.importError.set(null);
    this.importSuccess.set(null);
    this.importResult.set(null);

    this.registrationService.importExcel(file).subscribe({
      next: (response) => {
        this.importResult.set(response.data);
        this.importSuccess.set(
          `Import completed! ${response.data.savedRegistrations} registrations saved successfully. ` +
          `${response.data.invalidRows} rows had errors.`
        );
        this.importing.set(false);
        this.selectedFile.set(null);
        // Reset file input
        const fileInput = document.getElementById('excelFile') as HTMLInputElement;
        if (fileInput) fileInput.value = '';
      },
      error: (err: any) => {
        this.importError.set(err?.error?.message ?? 'Failed to import Excel file');
        this.importing.set(false);
      },
    });
  }

  downloadTemplate(): void {
    this.registrationService.downloadTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'registration_template.xlsx';
        link.click();
        window.URL.revokeObjectURL(url);
      },
      error: (err: any) => {
        console.error('Failed to download template:', err);
      },
    });
  }
}
