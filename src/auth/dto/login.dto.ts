import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'a@example.com' })
  email: string;

  @ApiProperty({ example: '<L:IS6zXxH1)' })
  password: string;
}
