import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { POST_TITLE_MAX_LENGTH } from '../../common/constants/column-lengths';
import { MIN_POST_PRICE } from '../../common/constants/price';
import { Trim } from '../../common/decorators/trim.decorator';

export class CreatePostDto {
  @ApiProperty({
    example: 'Xe đạp Asama còn mới',
    maxLength: POST_TITLE_MAX_LENGTH,
  })
  @Trim()
  @MaxLength(POST_TITLE_MAX_LENGTH)
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'Xe đi được 1 năm, đã thay lốp mới' })
  @Trim()
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    example: 1500000,
    minimum: MIN_POST_PRICE,
    description: 'Giá bán, đơn vị VND',
  })
  @Min(MIN_POST_PRICE)
  @IsInt()
  price: number;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;
}
