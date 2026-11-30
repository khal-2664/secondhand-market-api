import { ValidateBy, type ValidationOptions } from 'class-validator';
import { PASSWORD_RULE_MESSAGE } from '../constants/password';
import { isStrongPassword } from '../utils/password.util';

export const IsPasswordStrong = (
  options?: ValidationOptions,
): PropertyDecorator =>
  ValidateBy(
    {
      name: 'isPasswordStrong',
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && isStrongPassword(value),
        defaultMessage: () => PASSWORD_RULE_MESSAGE,
      },
    },
    options,
  );
