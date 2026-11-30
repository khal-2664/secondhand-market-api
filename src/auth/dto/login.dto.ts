import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'a@example.com' })
  email: string;

  @ApiProperty({ example: 'Matkhau@123' })
  password: string;
}
