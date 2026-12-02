import { Transform } from 'class-transformer';
import { trimIfString } from '../utils/string.util';

export const Trim = (): PropertyDecorator =>
  Transform(({ value }) => trimIfString(value));
