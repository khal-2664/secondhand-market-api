import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'a@example.com' })
  email: string;

  @ApiProperty({ example: 'Wd7$kPz3Lq!e' })
  password: string;
}
