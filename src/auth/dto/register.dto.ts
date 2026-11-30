import { ApiProperty } from '@nestjs/swagger';
import { PASSWORD_MIN_LENGTH } from '../../common/constants/password';

export class RegisterDto {
  @ApiProperty({ example: 'Nguyễn Văn A' })
  name: string;

  @ApiProperty({ example: 'a@example.com' })
  email: string;

  @ApiProperty({
    example: 'Wd7$kPz3Lq!e',
    description: `Ít nhất ${PASSWORD_MIN_LENGTH} ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt`,
  })
  password: string;
}
