import { HttpStatus } from '@nestjs/common';
import type { ValidationError } from 'class-validator';
import {
  flattenValidationMessages,
  toValidationError,
} from './validation.util';

describe('validation.util', () => {
  const errors = [
    {
      property: 'price',
      constraints: { min: 'price must not be less than 1' },
    },
    {
      property: 'status',
      constraints: { whitelistValidation: 'property status should not exist' },
    },
    {
      property: 'meta',
      children: [
        {
          property: 'note',
          constraints: { isString: 'note must be a string' },
        },
      ],
    },
  ] as ValidationError[];

  it('gom thông điệp của mọi trường, kể cả trường lồng nhau', () => {
    expect(flattenValidationMessages(errors)).toEqual([
      'price must not be less than 1',
      'property status should not exist',
      'note must be a string',
    ]);
  });

  it('tạo AppError VALIDATION_ERROR 400, details.message là mảng', () => {
    const error = toValidationError(errors);

    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(error.message).toBe(
      'price must not be less than 1; property status should not exist; note must be a string',
    );
    expect(error.details).toEqual({
      message: flattenValidationMessages(errors),
    });
  });
});
