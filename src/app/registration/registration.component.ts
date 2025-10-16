import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RegistrationService, RegistrationRequest } from './registration.service';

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
        this.submitSuccess.set(`Registered successfully with id ${res.id}`);
        this.form.reset();
        this.submitting.set(false);
      },
      error: (err: any) => {
        this.submitError.set(err?.message ?? 'Failed to register');
        this.submitting.set(false);
      },
    });
  }
}
