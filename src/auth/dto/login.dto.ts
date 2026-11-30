import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { Trim } from '../../common/decorators/trim.decorator';

export class LoginDto {
  @ApiProperty({ example: 'a@example.com' })
  @Trim()
  @IsString({ message: 'Email phải là chuỗi' })
  @IsNotEmpty({ message: 'Cần nhập email' })
  email: string;

  @ApiProperty({ example: 'Wd7$kPz3Lq!e' })
  @IsString({ message: 'Mật khẩu phải là chuỗi' })
  @IsNotEmpty({ message: 'Cần nhập mật khẩu' })
  password: string;
}
