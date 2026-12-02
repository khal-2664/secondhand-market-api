import { Global, Module } from '@nestjs/common';
import { currencyProvider, priceLimitProvider } from './business.providers';
import { CURRENCY, PRICE_LIMIT } from './tokens';

@Global()
@Module({
  providers: [currencyProvider, priceLimitProvider],
  exports: [CURRENCY, PRICE_LIMIT],
})
export class BusinessModule {}
