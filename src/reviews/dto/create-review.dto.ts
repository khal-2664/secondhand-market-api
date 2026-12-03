import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { REVIEW_COMMENT_MAX_LENGTH } from '../../common/constants/column-lengths';
import { REVIEW_STARS_MAX, REVIEW_STARS_MIN } from '../reviews.constants';

export class CreateReviewDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  orderId: string;

  @ApiProperty({ minimum: REVIEW_STARS_MIN, maximum: REVIEW_STARS_MAX })
  @Max(REVIEW_STARS_MAX)
  @Min(REVIEW_STARS_MIN)
  @IsInt()
  stars: number;

  @ApiPropertyOptional({ maxLength: REVIEW_COMMENT_MAX_LENGTH })
  @IsOptional()
  @MaxLength(REVIEW_COMMENT_MAX_LENGTH)
  @IsString()
  comment?: string;
}
