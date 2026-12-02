import { HttpStatus } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import { AppError } from '../app-error';

export function flattenValidationMessages(errors: ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}),
    ...flattenValidationMessages(error.children ?? []),
  ]);
}

export function toValidationError(errors: ValidationError[]): AppError {
  const messages = flattenValidationMessages(errors);
  return new AppError(
    'VALIDATION_ERROR',
    messages.join('; '),
    HttpStatus.BAD_REQUEST,
    { message: messages },
  );
}
