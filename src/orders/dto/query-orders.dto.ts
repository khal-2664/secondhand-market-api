import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import {
  PAGE_DEFAULT,
  PAGE_LIMIT_DEFAULT,
  PAGE_LIMIT_MAX,
  PAGE_LIMIT_MIN,
  PAGE_MIN,
} from '../../common/constants/pagination';

export class QueryOrdersDto {
  @ApiPropertyOptional({ minimum: PAGE_MIN, default: PAGE_DEFAULT })
  @IsOptional()
  @Type(() => Number)
  @Min(PAGE_MIN)
  @IsInt()
  page: number = PAGE_DEFAULT;

  @ApiPropertyOptional({
    minimum: PAGE_LIMIT_MIN,
    maximum: PAGE_LIMIT_MAX,
    default: PAGE_LIMIT_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @Max(PAGE_LIMIT_MAX)
  @Min(PAGE_LIMIT_MIN)
  @IsInt()
  limit: number = PAGE_LIMIT_DEFAULT;
}
