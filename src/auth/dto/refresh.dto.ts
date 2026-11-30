import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshDto {
  @ApiProperty({ description: 'Refresh token nhận được khi đăng nhập' })
  @IsString({ message: 'refreshToken phải là chuỗi' })
  @IsNotEmpty({ message: 'Cần gửi refreshToken' })
  refreshToken: string;
}
