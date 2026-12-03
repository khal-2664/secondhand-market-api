import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  PAGE_DEFAULT,
  PAGE_LIMIT_DEFAULT,
  PAGE_LIMIT_MAX,
  PAGE_LIMIT_MIN,
  PAGE_MIN,
} from '../../common/constants/pagination';
import { Trim } from '../../common/decorators/trim.decorator';
import {
  POST_FILTER_PRICE_MIN,
  POST_KEYWORD_MAX_LENGTH,
  POST_SORT_BY,
  POST_SORT_ORDER,
  type PostSortBy,
  type PostSortOrder,
} from '../posts.constants';

export class QueryPostsDto {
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

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ minimum: POST_FILTER_PRICE_MIN })
  @IsOptional()
  @Type(() => Number)
  @Min(POST_FILTER_PRICE_MIN)
  @IsInt()
  minPrice?: number;

  @ApiPropertyOptional({ minimum: POST_FILTER_PRICE_MIN })
  @IsOptional()
  @Type(() => Number)
  @Min(POST_FILTER_PRICE_MIN)
  @IsInt()
  maxPrice?: number;

  @ApiPropertyOptional({
    maxLength: POST_KEYWORD_MAX_LENGTH,
    example: 'Wave',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(POST_KEYWORD_MAX_LENGTH)
  q?: string;

  @ApiPropertyOptional({ enum: POST_SORT_BY, default: 'createdAt' })
  @IsOptional()
  @IsIn(POST_SORT_BY)
  sortBy: PostSortBy = 'createdAt';

  @ApiPropertyOptional({ enum: POST_SORT_ORDER, default: 'DESC' })
  @IsOptional()
  @IsIn(POST_SORT_ORDER)
  order: PostSortOrder = 'DESC';
}
