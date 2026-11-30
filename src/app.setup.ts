import {
  type INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { VALIDATION_PIPE_OPTIONS } from './common/constants/validation';
import { toValidationError } from './common/utils/validation.util';

export function setupApp(app: INestApplication): void {
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      ...VALIDATION_PIPE_OPTIONS,
      exceptionFactory: toValidationError,
    }),
  );
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}
