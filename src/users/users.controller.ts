import {
  ClassSerializerInterceptor,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { PublicUser } from '../auth/auth.types';
import { Roles } from '../auth/decorators/roles.decorator';
import { User } from '../entities/user.entity';
import { UserRole } from '../enums/user-role.enum';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'Danh sách người dùng (chỉ quản trị viên)' })
  @ApiResponse({ status: 200, description: 'Danh sách người dùng' })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ',
  })
  @ApiResponse({
    status: 403,
    description: 'Không phải quản trị viên (FORBIDDEN_ROLE)',
  })
  findAll(): Promise<PublicUser[]> {
    return this.usersService.findAll();
  }

  @Get(':id')
  @Roles(UserRole.Admin)
  @UseInterceptors(ClassSerializerInterceptor)
  @ApiOperation({ summary: 'Chi tiết người dùng (chỉ quản trị viên)' })
  @ApiResponse({
    status: 200,
    description: 'Thông tin người dùng, không có passwordHash',
  })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({
    status: 401,
    description: 'Chưa đăng nhập hoặc token không hợp lệ',
  })
  @ApiResponse({
    status: 403,
    description: 'Không phải quản trị viên (FORBIDDEN_ROLE)',
  })
  @ApiResponse({
    status: 404,
    description: 'Không có người dùng (USER_NOT_FOUND)',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<User> {
    return this.usersService.findOne(id);
  }
}
