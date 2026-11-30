import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsPasswordStrong } from '../../common/decorators/is-password-strong.decorator';
import { Trim } from '../../common/decorators/trim.decorator';
import {
  USER_EMAIL_MAX_LENGTH,
  USER_NAME_MAX_LENGTH,
} from '../../common/constants/column-lengths';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULE_MESSAGE,
} from '../../common/constants/password';

export class RegisterDto {
  @ApiProperty({ example: 'Nguyễn Văn A', maxLength: USER_NAME_MAX_LENGTH })
  @Trim()
  @MaxLength(USER_NAME_MAX_LENGTH, {
    message: `Tên tối đa ${USER_NAME_MAX_LENGTH} ký tự`,
  })
  @IsString({ message: 'Tên phải là chuỗi' })
  @IsNotEmpty({ message: 'Cần nhập tên' })
  name: string;

  @ApiProperty({ example: 'a@example.com', maxLength: USER_EMAIL_MAX_LENGTH })
  @Trim()
  @MaxLength(USER_EMAIL_MAX_LENGTH, {
    message: `Email tối đa ${USER_EMAIL_MAX_LENGTH} ký tự`,
  })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({
    example: 'Wd7$kPz3Lq!e',
    minLength: PASSWORD_MIN_LENGTH,
    description: PASSWORD_RULE_MESSAGE,
  })
  @IsPasswordStrong()
  password: string;
}
